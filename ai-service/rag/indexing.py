"""Document indexing: chunking, embedding and vector upsert.

Indexing is idempotent for unchanged content: chunk ids are deterministic and a
chunk whose content hash and embedding version already exist is not embedded
again. Content that changed is re-embedded, and ids that no longer exist for the
document (deleted pages, a shorter extraction) are removed after the new set has
been written successfully.
"""
from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from app import config

from .chunking import chunk_document, chunk_id
from .embeddings import EmbeddingError, get_embedding_service
from .vector_store import get_vector_store


class IndexingError(RuntimeError):
    """Raised when a document cannot be indexed."""


def _require(value: Any, field: str) -> str:
    text = str(value or "").strip()
    if not text:
        raise IndexingError(f"{field} is required for indexing")
    return text


def index_document(payload: dict[str, Any], *, force: bool = False) -> dict[str, Any]:
    started = time.time()
    document_id = _require(payload.get("documentId"), "documentId")
    # Company knowledge-base documents (Phase 8) have no tender; an empty
    # tenderId is stored rather than a fabricated one.
    tender_id = str(payload.get("tenderId") or "").strip()
    owner = _require(payload.get("owner"), "owner")
    document_name = str(payload.get("documentName") or "Document")[:300]
    try:
        version = int(payload.get("extractionVersion") or 1)
    except (TypeError, ValueError):
        version = 1

    chunks, report = chunk_document(payload)
    if not chunks:
        raise IndexingError(
            "No indexable text was found. Extract the document first or reprocess it."
        )

    embeddings = get_embedding_service()
    if not embeddings.is_configured():
        raise IndexingError(
            "No embedding provider is configured. Set EMBEDDING_PROVIDER and its API key."
        )

    store = get_vector_store()
    indexed_at = datetime.now(timezone.utc).isoformat()
    model_version = embeddings.version

    try:
        existing = store.document_chunks(document_id)
    except Exception as exc:  # noqa: BLE001
        raise IndexingError(f"Could not read existing vectors: {exc}") from exc

    existing_by_id = {row["id"]: row for row in existing}
    pending: list[tuple[str, Any, dict[str, Any]]] = []
    keep_ids: set[str] = set()
    skipped = 0
    updated = 0

    for chunk in chunks:
        identifier = chunk_id(document_id, version, chunk)
        keep_ids.add(identifier)
        previous = existing_by_id.get(identifier)
        unchanged = (
            previous is not None
            and not force
            and (previous.get("metadata") or {}).get("contentHash") == chunk.content_hash
            and (previous.get("metadata") or {}).get("embeddingVersion") == model_version
        )
        if unchanged:
            skipped += 1
            continue
        if previous is not None:
            updated += 1
        pending.append(
            (
                identifier,
                chunk,
                {
                    "documentId": document_id,
                    "documentName": document_name,
                    "tenderId": tender_id,
                    "owner": owner,
                    "extractionVersion": version,
                    "chunkIndex": chunk.chunk_index,
                    "pageStart": chunk.page_start,
                    "pageEnd": chunk.page_end,
                    "pages": ",".join(str(page) for page in chunk.pages),
                    "sectionTitle": chunk.section_title,
                    "sectionType": chunk.section_type,
                    "chunkType": chunk.chunk_type,
                    "contentHash": chunk.content_hash,
                    "charCount": chunk.char_count,
                    "embeddingVersion": model_version,
                    "embeddingProvider": embeddings.provider,
                    "embeddingModel": embeddings.model,
                    "indexedAt": indexed_at,
                },
            )
        )

    vectors: list[list[float]] = []
    if pending:
        texts = []
        for _, chunk, _meta in pending:
            title = (chunk.section_title or "").strip()
            prefix = "" if title.lower() in {"", "full document", "document"} else f"{title}\n"
            texts.append(f"{prefix}{chunk.text}")
        try:
            vectors = embeddings.embed_texts(texts)
        except EmbeddingError as exc:
            raise IndexingError(str(exc)) from exc
        if len(vectors) != len(pending):
            raise IndexingError(
                f"Embedding provider returned {len(vectors)} vectors for {len(pending)} chunks"
            )
        try:
            store.upsert(
                ids=[item[0] for item in pending],
                embeddings=vectors,
                documents=[item[1].text for item in pending],
                metadatas=[item[2] for item in pending],
            )
        except Exception as exc:  # noqa: BLE001
            raise IndexingError(f"Could not write vectors: {exc}") from exc

    stale_ids = [item_id for item_id in existing_by_id if item_id not in keep_ids]
    deleted = 0
    if stale_ids:
        try:
            deleted = store.delete_ids(stale_ids)
        except Exception as exc:  # noqa: BLE001
            raise IndexingError(f"Could not remove stale vectors: {exc}") from exc

    return {
        "documentId": document_id,
        "tenderId": tender_id,
        "extractionVersion": version,
        "chunks": len(chunks),
        "created": len(pending) - updated,
        "updated": updated,
        "skipped": skipped,
        "deleted": deleted,
        "embedded": len(vectors),
        "collection": store.collection_name,
        "embedding": embeddings.describe(),
        "chunking": {
            "chunkSize": config.CHUNK_SIZE,
            "chunkOverlap": config.CHUNK_OVERLAP,
            "maxDocumentChars": config.MAX_DOCUMENT_CHARS,
            **report,
        },
        "durationMs": int((time.time() - started) * 1000),
        "indexedAt": indexed_at,
    }


def delete_document_vectors(document_id: str) -> dict[str, Any]:
    store = get_vector_store()
    removed = store.delete_document(document_id)
    return {"documentId": document_id, "deleted": removed}


def delete_tender_vectors(tender_id: str) -> dict[str, Any]:
    store = get_vector_store()
    removed = store.delete_tender(tender_id)
    return {"tenderId": tender_id, "deleted": removed}


def index_stats(owner: str | None = None) -> dict[str, Any]:
    store = get_vector_store()
    embeddings = get_embedding_service()
    health = store.healthy()
    if not health.get("available"):
        return {"vectorStore": health, "embedding": embeddings.describe(), "totalChunks": 0}

    where = {"owner": str(owner)} if owner else None
    try:
        rows = store.get_where(where, include_documents=False) if where else store.get_where({}, include_documents=False)
    except Exception as exc:  # noqa: BLE001
        return {
            "vectorStore": {**health, "available": False, "error": str(exc)[:300]},
            "embedding": embeddings.describe(),
            "totalChunks": 0,
        }

    documents: dict[str, dict[str, Any]] = {}
    for row in rows:
        metadata = row.get("metadata") or {}
        document_id = metadata.get("documentId", "")
        entry = documents.setdefault(
            document_id,
            {
                "documentId": document_id,
                "documentName": metadata.get("documentName", ""),
                "tenderId": metadata.get("tenderId", ""),
                "chunks": 0,
                "pages": set(),
                "embeddingVersion": metadata.get("embeddingVersion", ""),
            },
        )
        entry["chunks"] += 1
        try:
            entry["pages"].add(int(metadata.get("pageStart") or 0))
        except (TypeError, ValueError):
            pass

    items = []
    for entry in documents.values():
        pages = sorted(page for page in entry.pop("pages") if page > 0)
        items.append({**entry, "pagesIndexed": len(pages)})
    items.sort(key=lambda item: (-item["chunks"], item["documentName"]))

    return {
        "vectorStore": health,
        "embedding": embeddings.describe(),
        "totalChunks": len(rows),
        "totalDocuments": len(items),
        "documents": items,
    }
