"""Advanced page-level extraction and document intelligence for PDF/DOCX.

The extractor intentionally reports only what is present in the file: page text,
detected headings/tables, rule-based sections and rule-based candidate
requirements with source references. Missing information stays missing.
"""
from __future__ import annotations

import io
import re
from datetime import date, datetime
from typing import Any

from .. import config
from ..ocr import get_ocr_engine, ocr_status
from .requirements import extract_deadlines, extract_requirements
from .structure import build_sections, canonical_type, is_heading_candidate
from .validation import validate_document


class DocumentProcessingError(Exception):
    def __init__(self, message: str, status_code: int = 422):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


# --------------------------------------------------------------------------
# small helpers
# --------------------------------------------------------------------------
def _normalise_text(value: str) -> str:
    """Normalises spacing but preserves paragraph and line structure."""
    text = (value or "").replace("\r\n", "\n").replace("\r", "\n").replace("\u00a0", " ")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return "\n".join(line.strip() for line in text.split("\n")).strip()


def _clean_inline(value: str) -> str:
    return re.sub(r"\s+", " ", (value or "")).strip()


def _json_safe(value: Any) -> Any:
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, (str, int, float, bool)) or value is None:
        return value
    return str(value)


def _metadata_dict(raw: dict) -> dict:
    result = {}
    for key, value in (raw or {}).items():
        if value in (None, "", b""):
            continue
        result[key] = _json_safe(value)
    return result


def _page_entry(number: int, text: str, is_scanned: bool, ocr_status_value: str = "not-needed") -> dict:
    clean = _normalise_text(text)
    char_count = len(clean)
    return {
        "pageNumber": number,
        "charCount": char_count,
        "wordCount": len(clean.split()),
        "isScanned": bool(is_scanned),
        "ocrApplied": ocr_status_value == "applied",
        "ocrStatus": ocr_status_value,
        "text": clean,
    }


def _median(values: list[float]) -> float:
    if not values:
        return 10.0
    ordered = sorted(values)
    return ordered[len(ordered) // 2]


def _looks_like_heading(text: str) -> bool:
    return is_heading_candidate(text)


def _ocr_page(engine, page, warnings: list[str], failures: list[dict], page_number: int, budget: dict) -> tuple[str, str]:
    """Returns (text, ocr_status) for one image-based page."""
    if engine is None:
        return "", "unavailable"
    if budget["used"] >= config.OCR_MAX_PAGES:
        return "", "skipped-limit"

    try:
        pixmap = page.get_pixmap(dpi=config.OCR_DPI)
        image_bytes = pixmap.tobytes("png")
    except Exception as exc:  # noqa: BLE001 - render failures must not break extraction
        failures.append({"pageNumber": page_number, "error": f"render failed: {exc}"})
        warnings.append(f"Page {page_number}: OCR render failed ({exc}).")
        return "", "failed"

    result = engine.recognize(image_bytes, config.OCR_LANGUAGE)
    budget["used"] += 1
    if result.get("error"):
        failures.append({"pageNumber": page_number, "error": str(result["error"])[:300]})
        warnings.append(f"Page {page_number}: OCR failed ({result['error']}).")
        return "", "failed"

    text = _normalise_text(result.get("text") or "")
    if not text:
        failures.append({"pageNumber": page_number, "error": "no text recognised"})
        warnings.append(f"Page {page_number}: OCR returned no text.")
        return "", "failed"

    return text, "applied"


# --------------------------------------------------------------------------
# PDF
# --------------------------------------------------------------------------
def _pdf_headings(document, pages: list[dict]) -> list[dict]:
    """Finds heading candidates using font size, weight and numbering."""
    candidates: list[dict] = []
    try:
        sizes: list[float] = []
        for page in document:
            for block in page.get_text("dict").get("blocks", []):
                for line in block.get("lines", []):
                    for span in line.get("spans", []):
                        if span.get("text", "").strip():
                            sizes.append(float(span.get("size") or 0))
        body_size = _median([size for size in sizes if size > 0]) or 10.0

        for index in range(document.page_count):
            page = document.load_page(index)
            order = 0
            for block in page.get_text("dict").get("blocks", []):
                for line in block.get("lines", []):
                    spans = [s for s in line.get("spans", []) if (s.get("text") or "").strip()]
                    if not spans:
                        continue
                    text = _clean_inline("".join(span.get("text", "") for span in spans))
                    if not text or len(text) > config.MAX_SECTION_TITLE_CHARS:
                        order += 1
                        continue
                    max_size = max(float(span.get("size") or 0) for span in spans)
                    bold = any(
                        int(span.get("flags") or 0) & 16 or "bold" in str(span.get("font", "")).lower()
                        for span in spans
                    )
                    numbered = bool(re.match(r"^\s*\d{1,2}(?:\.\d{1,2}){0,3}[.)]?\s+\S", text))
                    headingish = _looks_like_heading(text)
                    size_ok = max_size >= body_size * config.HEADING_SIZE_RATIO
                    boldish = bold and max_size >= body_size * 1.02

                    if headingish and (size_ok or (boldish and numbered)):
                        confidence = 0.7
                        if size_ok:
                            confidence += 0.1
                        if numbered:
                            confidence += 0.08
                        if canonical_type(text)[1] >= 0.8:
                            confidence += 0.05
                        candidates.append(
                            {
                                "title": text,
                                "pageNumber": index + 1,
                                "order": order,
                                "level": 1 if size_ok else 2,
                                "confidence": round(min(0.95, confidence), 2),
                                "method": "rule-based-layout",
                            }
                        )
                    order += 1
    except Exception:  # noqa: BLE001 - layout analysis is best-effort
        return []
    return candidates


def _pdf_tables(document, warnings: list[str], max_tables: int = 100) -> list[dict]:
    tables: list[dict] = []
    try:
        for index in range(document.page_count):
            page = document.load_page(index)
            try:
                finder = page.find_tables()
            except Exception:  # noqa: BLE001 - older builds may not support it
                continue
            for table_index, table in enumerate(getattr(finder, "tables", []) or []):
                if len(tables) >= max_tables:
                    warnings.append("Only the first 100 tables were reported.")
                    return tables
                try:
                    rows = table.extract() or []
                except Exception:  # noqa: BLE001
                    continue
                cleaned_rows = []
                for row in rows[:200]:
                    cleaned = [_clean_inline(cell or "") for cell in (row or [])[:30]]
                    if any(cleaned):
                        cleaned_rows.append(cleaned)
                if not cleaned_rows:
                    continue
                tables.append(
                    {
                        "pageNumber": index + 1,
                        "index": table_index,
                        "rowCount": len(cleaned_rows),
                        "columnCount": max(len(row) for row in cleaned_rows),
                        "rows": cleaned_rows,
                    }
                )
    except Exception as exc:  # noqa: BLE001 - table extraction is best-effort
        warnings.append(f"Table detection was limited: {exc}")
    return tables


def _extract_pdf(data: bytes) -> dict:
    try:
        import pymupdf  # type: ignore
    except ImportError:  # pragma: no cover - pymupdf is a hard dependency
        import fitz as pymupdf  # type: ignore

    try:
        document = pymupdf.open(stream=data, filetype="pdf")
    except Exception as exc:  # noqa: BLE001 - library raises many types
        raise DocumentProcessingError(f"Could not read the PDF: {exc}") from exc

    if getattr(document, "needs_pass", False):
        document.close()
        raise DocumentProcessingError("This PDF is password protected", 422)

    warnings: list[str] = []
    failures: list[dict] = []
    engine = get_ocr_engine() if config.OCR_ENABLED else None
    ocr_budget = {"used": 0}

    if config.OCR_ENABLED and engine is None:
        warnings.append(
            "OCR is enabled but Tesseract is unavailable; scanned pages keep no recognised text."
        )
    elif not config.OCR_ENABLED:
        warnings.append("OCR is disabled; scanned pages are flagged but not recognised.")

    pages: list[dict] = []
    scanned_pages: list[int] = []
    ocr_pages: list[int] = []
    empty_pages: list[int] = []

    try:
        page_total = document.page_count
        limit = min(page_total, config.MAX_PAGES_REPORTED)
        if page_total > limit:
            warnings.append(
                f"Only the first {limit} of {page_total} pages were extracted."
            )

        for index in range(limit):
            page = document.load_page(index)
            text = _normalise_text(page.get_text("text"))
            is_scanned = len(text) < config.OCR_MIN_TEXT_CHARS
            status_value = "not-needed"

            if is_scanned:
                scanned_pages.append(index + 1)
                if engine is not None:
                    ocr_text, status_value = _ocr_page(
                        engine, page, warnings, failures, index + 1, ocr_budget
                    )
                    if status_value == "applied":
                        text = ocr_text
                        ocr_pages.append(index + 1)
                        warnings.append(f"Page {index + 1} was processed with OCR.")
                elif config.OCR_ENABLED:
                    status_value = "unavailable"

            if not text.strip():
                empty_pages.append(index + 1)

            pages.append(_page_entry(index + 1, text, is_scanned and status_value != "applied", status_value))

        metadata = _metadata_dict(document.metadata or {})
        heading_candidates = _pdf_headings(document, pages)
        tables = _pdf_tables(document, warnings)
    finally:
        document.close()

    sections = build_sections(heading_candidates, pages, len(pages))
    sections_by_page = _sections_by_page(sections)
    requirements = extract_requirements(pages, sections_by_page)
    deadlines = extract_deadlines(pages)

    full_text = "\n\n".join(page["text"] for page in pages if page["text"])
    quality = _quality(pages, len(pages), scanned_pages, ocr_pages, failures, empty_pages)

    if not sections:
        warnings.append("No section headings were detected in this document.")
    if not requirements:
        warnings.append("No obligation sentences (shall/must/required) were found.")
    if empty_pages:
        warnings.append(f"{len(empty_pages)} page(s) contain no extractable text: {empty_pages[:20]}")

    return {
        "fileType": "pdf",
        "mimeType": "application/pdf",
        "pageCount": len(pages),
        "pages": pages,
        "metadata": metadata,
        "tables": tables,
        "sections": sections,
        "requirements": requirements,
        "deadlines": deadlines,
        "textPreview": full_text[: config.TEXT_PREVIEW_CHARS],
        "totalCharacters": len(full_text),
        "scannedPages": scanned_pages,
        "warnings": warnings,
        "quality": quality,
        "ocr": _ocr_report(engine, ocr_pages, failures, len(scanned_pages), ocr_budget),
        "processing": {
            "extractor": "pymupdf",
            "ocrEnabled": config.OCR_ENABLED,
            "ocr": ocr_status(),
            "processorVersion": config.PROCESSOR_VERSION,
        },
    }


# --------------------------------------------------------------------------
# DOCX
# --------------------------------------------------------------------------
_PAGE_BREAK_RE = re.compile(r'<w:br[^>]*w:type="page"', re.IGNORECASE)
_LAST_PAGE_BREAK_RE = re.compile(r"<w:lastRenderedPageBreak", re.IGNORECASE)


def _docx_style_heading(paragraph) -> tuple[str, int] | None:
    try:
        name = (paragraph.style.name or "").strip()
    except Exception:  # noqa: BLE001
        return None
    match = re.match(r"(?:Heading|Titre)\s*(\d)", name, re.IGNORECASE)
    if match:
        return "heading", int(match.group(1))
    if name.lower() in {"title", "subtitle"}:
        return "heading", 1 if name.lower() == "title" else 2
    return None


def _extract_docx(data: bytes) -> dict:
    try:
        import docx  # type: ignore
        from docx.table import Table  # type: ignore
        from docx.text.paragraph import Paragraph  # type: ignore
    except ImportError as exc:  # pragma: no cover
        raise DocumentProcessingError("DOCX support is not installed", 500) from exc

    try:
        document = docx.Document(io.BytesIO(data))
    except Exception as exc:  # noqa: BLE001
        raise DocumentProcessingError(f"Could not read the DOCX file: {exc}") from exc

    warnings: list[str] = ["DOCX pagination is estimated from explicit page breaks and headings."]
    pages: list[dict] = []
    current_lines: list[str] = []
    candidates: list[dict] = []
    tables: list[dict] = []
    order = 0
    current_page_index = 0

    def flush() -> None:
        nonlocal current_lines
        pages.append(_page_entry(len(pages) + 1, "\n".join(current_lines), False))
        current_lines = []

    def body_items():
        """Yields paragraphs and tables in document order."""
        parent = document.element.body
        for child in parent.iterchildren():
            tag = child.tag.split("}")[-1]
            if tag == "p":
                yield Paragraph(child, document)
            elif tag == "tbl":
                yield Table(child, document)

    # Header/footer text is informational only; it is not part of the body flow.
    headers_footers: dict[str, list[str]] = {"headers": [], "footers": []}
    for section in document.sections:
        for kind, container in (("headers", section.header), ("footers", section.footer)):
            try:
                if container.is_linked_to_previous:
                    continue
                for paragraph in container.paragraphs:
                    text = _clean_inline(paragraph.text)
                    if text and text not in headers_footers[kind]:
                        headers_footers[kind].append(text)
            except Exception:  # noqa: BLE001 - header access varies by section
                continue

    for item in body_items():
        if isinstance(item, Paragraph):
            text = item.text or ""
            style_heading = _docx_style_heading(item)
            xml = item._p.xml  # noqa: SLF001 - python-docx exposes no break API
            if _PAGE_BREAK_RE.search(xml) or _LAST_PAGE_BREAK_RE.search(xml):
                if text.strip():
                    current_lines.append(text)
                flush()
                current_page_index = len(pages) - 1
            else:
                if text.strip():
                    current_lines.append(text)

            if style_heading and text.strip():
                candidates.append(
                    {
                        "title": _clean_inline(text),
                        "pageNumber": len(pages) + 1,
                        "order": order,
                        "level": style_heading[1],
                        "confidence": 0.9,
                        "method": "docx-style",
                    }
                )
            order += 1
        else:
            rows: list[list[str]] = []
            for row in item.rows:
                cells = [_clean_inline(cell.text) for cell in row.cells]
                if any(cells):
                    rows.append(cells)
            if not rows:
                continue
            tables.append(
                {
                    "pageNumber": len(pages) + 1,
                    "index": len(tables),
                    "rowCount": len(rows),
                    "columnCount": max(len(row) for row in rows),
                    "rows": rows[:200],
                }
            )
            for row in rows:
                current_lines.append(" | ".join(cell for cell in row if cell))
            order += 1

    if current_lines or not pages:
        flush()

    if not candidates:
        # Fall back to text-shape heuristics when no Word heading styles are used.
        for page in pages:
            for line_index, line in enumerate(page["text"].split("\n")):
                if line and _looks_like_heading(line):
                    candidates.append(
                        {
                            "title": line,
                            "pageNumber": page["pageNumber"],
                            "order": line_index,
                            "level": 2,
                            "confidence": 0.65,
                            "method": "rule-based-text",
                        }
                    )

    core = document.core_properties
    metadata = _metadata_dict(
        {
            "title": core.title,
            "author": core.author,
            "subject": core.subject,
            "category": core.category,
            "keywords": core.keywords,
            "comments": core.comments,
            "created": core.created,
            "modified": core.modified,
            "lastModifiedBy": core.last_modified_by,
            "revision": core.revision,
            "paragraphCount": len(document.paragraphs),
            "tableCount": len(document.tables),
            "sectionCount": len(document.sections),
        }
    )
    if headers_footers["headers"]:
        metadata["headers"] = headers_footers["headers"][:10]
    if headers_footers["footers"]:
        metadata["footers"] = headers_footers["footers"][:10]

    sections = build_sections(candidates, pages, len(pages))
    sections_by_page = _sections_by_page(sections)
    requirements = extract_requirements(pages, sections_by_page)
    deadlines = extract_deadlines(pages)

    full_text = "\n\n".join(page["text"] for page in pages if page["text"])
    empty_pages = [page["pageNumber"] for page in pages if not page["text"].strip()]
    quality = _quality(pages, len(pages), [], [], [], empty_pages)

    if not sections:
        warnings.append("No section headings were detected in this document.")
    if not requirements:
        warnings.append("No obligation sentences (shall/must/required) were found.")

    return {
        "fileType": "docx",
        "mimeType": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "pageCount": len(pages),
        "pages": pages,
        "metadata": metadata,
        "tables": tables,
        "sections": sections,
        "requirements": requirements,
        "deadlines": deadlines,
        "textPreview": full_text[: config.TEXT_PREVIEW_CHARS],
        "totalCharacters": len(full_text),
        "scannedPages": [],
        "warnings": warnings,
        "quality": quality,
        "ocr": _ocr_report(None, [], [], 0, {"used": 0}),
        "processing": {
            "extractor": "python-docx",
            "ocrEnabled": False,
            "ocr": ocr_status(),
            "processorVersion": config.PROCESSOR_VERSION,
        },
    }


# --------------------------------------------------------------------------
# shared post-processing
# --------------------------------------------------------------------------
def _sections_by_page(sections: list[dict]) -> dict[int, dict]:
    mapping: dict[int, dict] = {}
    for section in sections:
        for page in range(section["startPage"], section["endPage"] + 1):
            mapping.setdefault(page, section)
    return mapping


def _quality(
    pages: list[dict],
    page_count: int,
    scanned_pages: list[int],
    ocr_pages: list[int],
    failures: list[dict],
    empty_pages: list[int],
) -> dict:
    pages_with_text = sum(1 for page in pages if page["charCount"] > 0)
    total_characters = sum(page["charCount"] for page in pages)
    coverage = round(pages_with_text / page_count, 3) if page_count else 0.0
    return {
        "pageCount": page_count,
        "pagesWithText": pages_with_text,
        "pagesWithoutText": len(empty_pages),
        "emptyPages": empty_pages[:50],
        "textCoverage": coverage,
        "totalCharacters": total_characters,
        "scannedPages": len(scanned_pages),
        "ocrPages": len(ocr_pages),
        "ocrFailures": len(failures),
    }


def _ocr_report(engine, ocr_pages: list[int], failures: list[dict], scanned_count: int, budget: dict) -> dict:
    status = ocr_status()
    return {
        "enabled": config.OCR_ENABLED,
        "engine": status.get("engine", "tesseract"),
        "available": bool(status.get("available")),
        "reason": status.get("reason", ""),
        "appliedPages": ocr_pages,
        "failedPages": failures[:50],
        "scannedPageCount": scanned_count,
        "pagesAttempted": budget.get("used", 0),
        "language": config.OCR_LANGUAGE,
        "maxPages": config.OCR_MAX_PAGES,
    }


def extract_document(filename: str, data: bytes, document_id: str | None = None) -> dict:
    """Validates and extracts a document, returning a structured JSON payload."""
    facts = validate_document(filename, data)

    if facts["container"] == "pdf":
        result = _extract_pdf(data)
    else:
        result = _extract_docx(data)

    if not result["pages"]:
        raise DocumentProcessingError("No readable pages were found in the document")
    if not any(page["charCount"] for page in result["pages"]):
        raise DocumentProcessingError(
            "No extractable text was found. The document may be empty, image-only without OCR, "
            "or protected.",
            422,
        )

    return {
        "status": "completed",
        "documentId": document_id,
        "fileName": filename,
        "fileSize": len(data),
        "processorVersion": config.PROCESSOR_VERSION,
        **result,
    }
