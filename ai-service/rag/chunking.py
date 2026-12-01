"""Section-aware and page-aware chunking for extracted tender documents.

The chunker consumes the Phase 4 output (pages + sections) and produces chunks
that always keep their document, tender, section and page references. It never
invents text: every chunk is a contiguous excerpt of the extracted page text
(or a rendered table row set that Phase 4 already detected).
"""
from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass, field
from typing import Any, Iterable

from langchain_text_splitters import RecursiveCharacterTextSplitter

from app import config

_WHITESPACE = re.compile(r"[ \t\u00a0]+")
_PARAGRAPH_BREAK = re.compile(r"\n\s*\n")
_SENTENCE_END = re.compile(r"(?<=[.!?;:])\s+")


@dataclass
class Chunk:
    chunk_index: int
    text: str
    page_start: int
    page_end: int
    pages: list[int]
    section_title: str
    section_type: str
    chunk_type: str
    content_hash: str
    char_count: int
    overlap_chars: int = 0
    extra: dict[str, Any] = field(default_factory=dict)

    def to_payload(self) -> dict[str, Any]:
        return {
            "chunkIndex": self.chunk_index,
            "text": self.text,
            "pageStart": self.page_start,
            "pageEnd": self.page_end,
            "pages": self.pages,
            "sectionTitle": self.section_title,
            "sectionType": self.section_type,
            "chunkType": self.chunk_type,
            "contentHash": self.content_hash,
            "charCount": self.char_count,
            "overlapChars": self.overlap_chars,
        }


def normalise_text(value: Any) -> str:
    """Collapses horizontal whitespace while keeping paragraph breaks."""
    raw = str(value or "").replace("\r\n", "\n").replace("\r", "\n")
    lines = [_WHITESPACE.sub(" ", line).strip() for line in raw.split("\n")]
    joined = "\n".join(lines)
    return re.sub(r"\n{3,}", "\n\n", joined).strip()


def fingerprint(text: str) -> str:
    """Hash of the normalised text, used to avoid duplicate chunks."""
    compact = re.sub(r"\s+", " ", text or "").strip().lower()
    return hashlib.sha256(compact.encode("utf-8")).hexdigest()[:32]


def chunk_id(document_id: str, extraction_version: int, chunk: Chunk) -> str:
    """Deterministic id so re-indexing the same content upserts instead of duplicating."""
    seed = f"{document_id}|{extraction_version}|{chunk.chunk_index}|{chunk.content_hash}"
    return hashlib.sha256(seed.encode("utf-8")).hexdigest()[:40]


def _section_ranges(sections: Iterable[dict[str, Any]], page_count: int) -> dict[int, dict[str, Any]]:
    """Maps each page to the section whose page range covers it."""
    page_sections: dict[int, dict[str, Any]] = {}
    ordered = sorted(
        (section for section in sections if isinstance(section, dict)),
        key=lambda section: (int(section.get("startPage") or 1), int(section.get("endPage") or 1)),
    )
    for section in ordered:
        try:
            start = max(1, int(section.get("startPage") or 1))
            end = max(start, int(section.get("endPage") or start))
        except (TypeError, ValueError):
            continue
        for page in range(start, min(end, page_count) + 1):
            page_sections.setdefault(page, section)
    return page_sections


def _split_paragraph(paragraph: str, chunk_size: int, overlap: int) -> list[str]:
    """Splits an oversized paragraph on sentence/word boundaries, never mid-word."""
    if len(paragraph) <= chunk_size:
        return [paragraph]
    splitter = RecursiveCharacterTextSplitter(
        chunk_size=chunk_size,
        chunk_overlap=overlap,
        separators=["\n\n", "\n", ". ", "; ", ", ", " ", ""],
        keep_separator=True,
        length_function=len,
    )
    pieces = [piece.strip() for piece in splitter.split_text(paragraph) if piece.strip()]
    return pieces or [paragraph[:chunk_size]]


def _overlap_tail(text: str, overlap: int) -> str:
    """Returns a sentence-aligned tail of `text` no longer than `overlap`."""
    if overlap <= 0 or not text:
        return ""
    tail = text[-overlap:]
    # Prefer starting at a sentence boundary inside the tail.
    match = _SENTENCE_END.search(tail)
    if match and len(tail) - match.end() > overlap // 3:
        tail = tail[match.end() :]
    return tail.strip()


def chunk_document(
    payload: dict[str, Any],
    *,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
    max_document_chars: int | None = None,
    max_chunks: int | None = None,
) -> tuple[list[Chunk], dict[str, Any]]:
    """Builds chunks from a document payload.

    `payload` needs `pages` (`pageNumber`, `text`) and may include `sections`
    (`title`, `type`, `startPage`, `endPage`) and `tables` (`pageNumber`, `rows`).
    Returns the chunks plus a report describing truncation and deduplication.
    """
    chunk_size = max(200, chunk_size or config.CHUNK_SIZE)
    overlap = max(0, min(chunk_overlap if chunk_overlap is not None else config.CHUNK_OVERLAP, chunk_size // 2))
    max_chars = max(1000, max_document_chars or config.MAX_DOCUMENT_CHARS)
    chunk_cap = max(1, max_chunks or config.MAX_CHUNKS_PER_DOCUMENT)

    raw_pages = payload.get("pages") if isinstance(payload.get("pages"), list) else []
    pages: list[dict[str, Any]] = []
    for index, page in enumerate(raw_pages):
        if not isinstance(page, dict):
            continue
        try:
            number = int(page.get("pageNumber") or index + 1)
        except (TypeError, ValueError):
            number = index + 1
        pages.append({"pageNumber": max(1, number), "text": normalise_text(page.get("text"))})
    pages.sort(key=lambda item: item["pageNumber"])

    top_section = {
        "title": "Full document",
        "type": "other",
    }
    page_sections = _section_ranges(payload.get("sections") or [], len(pages))
    document_title = normalise_text(payload.get("documentName") or "")

    chunks: list[Chunk] = []
    seen: set[str] = set()
    # fingerprint -> chunk position, so repeated boilerplate keeps its page
    # references on the existing chunk instead of creating a duplicate.
    seen_index: dict[str, int] = {}
    report = {
        "pagesConsidered": len(pages),
        "charactersConsidered": 0,
        "charactersSkipped": 0,
        "truncated": False,
        "duplicateChunks": 0,
        "emptyPages": 0,
        "tablesIndexed": 0,
    }

    buffer: list[dict[str, Any]] = []
    buffer_section: dict[str, Any] | None = None
    pending_overlap = ""
    total_chars = 0

    def flush() -> None:
        nonlocal buffer, pending_overlap
        if not buffer:
            pending_overlap = ""
            return
        body = "\n\n".join(block["text"] for block in buffer if block["text"]).strip()
        if not body:
            buffer = []
            pending_overlap = ""
            return
        text = f"{pending_overlap}\n\n{body}".strip() if pending_overlap else body
        page_numbers = sorted({block["page"] for block in buffer})
        section = buffer[0].get("section") or top_section
        hash_value = fingerprint(body)
        if hash_value in seen:
            report["duplicateChunks"] += 1
            existing = chunks[seen_index[hash_value]]
            merged_pages = sorted(set(existing.pages) | set(page_numbers))
            existing.pages = merged_pages
            existing.page_end = max(existing.page_end, page_numbers[-1])
        elif len(text) >= config.MIN_CHUNK_CHARS or not chunks:
            chunks.append(
                Chunk(
                    chunk_index=len(chunks),
                    text=text,
                    page_start=page_numbers[0],
                    page_end=page_numbers[-1],
                    pages=page_numbers,
                    section_title=str(section.get("title") or document_title or "Document"),
                    section_type=str(section.get("type") or "other"),
                    chunk_type="text",
                    content_hash=hash_value,
                    char_count=len(text),
                )
            )
            seen.add(hash_value)
            seen_index[hash_value] = len(chunks) - 1
        pending_overlap = _overlap_tail(body, overlap)
        buffer = []

    for page in pages:
        text = page["text"]
        page_number = page["pageNumber"]
        if not text:
            report["emptyPages"] += 1
            continue

        remaining = max_chars - total_chars
        if remaining <= 0:
            report["truncated"] = True
            break
        if len(text) > remaining:
            text = text[:remaining]
            report["truncated"] = True
        total_chars += len(text)
        report["charactersConsidered"] = total_chars
        if report["truncated"]:
            report["charactersSkipped"] = max(
                0, sum(len(item["text"]) for item in pages) - total_chars
            )

        section = page_sections.get(page_number)
        section_key = (section or top_section).get("title")
        current_key = (buffer_section or {}).get("title") if buffer_section else None
        if buffer and section_key != current_key:
            flush()

        paragraphs = [part.strip() for part in _PARAGRAPH_BREAK.split(text) if part.strip()]
        if not paragraphs:
            paragraphs = [text]

        for paragraph in paragraphs:
            for piece in _split_paragraph(paragraph, chunk_size, overlap):
                if buffer and sum(len(block["text"]) for block in buffer) + len(piece) + 2 > chunk_size:
                    flush()
                buffer.append(
                    {
                        "text": piece,
                        "page": page_number,
                        "section": section or top_section,
                    }
                )
                if not buffer_section:
                    buffer_section = section or top_section
                if sum(len(block["text"]) for block in buffer) >= chunk_size:
                    flush()
                    buffer_section = section or top_section

        if len(chunks) >= chunk_cap:
            report["truncated"] = True
            break

    flush()

    # Tables detected in Phase 4 are searchable in their own right.
    tables = payload.get("tables") if isinstance(payload.get("tables"), list) else []
    for table in tables:
        if not isinstance(table, dict):
            continue
        rows = table.get("rows") if isinstance(table.get("rows"), list) else []
        rendered_rows = []
        for row in rows:
            if not isinstance(row, list):
                continue
            cells = [normalise_text(cell) for cell in row if normalise_text(cell)]
            if cells:
                rendered_rows.append(" | ".join(cells))
        if not rendered_rows:
            continue
        table_text = "\n".join(rendered_rows)[: chunk_size * 2]
        hash_value = fingerprint(table_text)
        if hash_value in seen:
            report["duplicateChunks"] += 1
            continue
        try:
            page_number = max(1, int(table.get("pageNumber") or 1))
        except (TypeError, ValueError):
            page_number = 1
        chunks.append(
            Chunk(
                chunk_index=len(chunks),
                text=table_text,
                page_start=page_number,
                page_end=page_number,
                pages=[page_number],
                section_title=str(
                    (page_sections.get(page_number) or top_section).get("title") or "Table"
                ),
                section_type=str((page_sections.get(page_number) or top_section).get("type") or "other"),
                chunk_type="table",
                content_hash=hash_value,
                char_count=len(table_text),
                extra={"tableIndex": table.get("index")},
            )
        )
        seen.add(hash_value)
        report["tablesIndexed"] += 1
        if len(chunks) >= chunk_cap:
            report["truncated"] = True
            break

    # Re-number so ids stay sequential even after duplicate removal.
    for index, chunk in enumerate(chunks):
        chunk.chunk_index = index

    report["chunks"] = len(chunks)
    report["charactersIndexed"] = sum(chunk.char_count for chunk in chunks)
    return chunks, report
