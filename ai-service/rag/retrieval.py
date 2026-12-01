"""Semantic, lexical and hybrid retrieval over ChromaDB chunks.

Access control is enforced twice: the Node API verifies ownership before it
calls this service, and every vector query filters on the `owner` metadata
field, so a document belonging to another user can never be returned.
"""
from __future__ import annotations

import math
import re
import time
from typing import Any

from app import config

from .embeddings import EmbeddingError, get_embedding_service
from .vector_store import VectorStoreError, get_vector_store

_TOKEN_SPLIT = re.compile(r"[^a-z0-9']+")

_STOPWORDS = {
    "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "is", "are", "was",
    "were", "be", "been", "being", "what", "which", "who", "whom", "this", "that", "these",
    "those", "it", "its", "as", "at", "by", "from", "has", "have", "had", "do", "does", "did",
    "can", "could", "should", "would", "will", "shall", "may", "might", "must", "about", "into",
    "please", "explain", "tell", "me", "us", "there", "their", "any", "all", "how", "when",
    "where", "why", "if", "not", "no", "yes", "per", "under", "over", "than", "then",
}


def tokenize_query(text: str) -> list[str]:
    tokens = [token.strip("'") for token in _TOKEN_SPLIT.split((text or "").lower())]
    return [token for token in tokens if len(token) > 1 and token not in _STOPWORDS]


def build_where(
    owner: str,
    tender_id: str | None = None,
    document_ids: list[str] | None = None,
    section_types: list[str] | None = None,
) -> dict[str, Any]:
    """Builds an AND filter. `owner` is mandatory; omission is a programming error."""
    if not owner:
        raise ValueError("owner is required for vector retrieval")
    clauses: list[dict[str, Any]] = [{"owner": str(owner)}]
    if tender_id:
        clauses.append({"tenderId": str(tender_id)})
    if document_ids:
        clean = [str(item) for item in document_ids if item]
        if clean:
            clauses.append({"documentId": {"$in": clean}})
    if section_types:
        clean = [str(item) for item in section_types if item]
        if clean:
            clauses.append({"sectionType": {"$in": clean}})
    if len(clauses) == 1:
        return clauses[0]
    return {"$and": clauses}


def _bm25_scores(query_terms: list[str], rows: list[dict[str, Any]]) -> dict[str, float]:
    """Okapi BM25 over the candidate chunk texts, keyed by chunk id."""
    if not query_terms or not rows:
        return {}
    documents = [(row["id"], tokenize_query(row.get("text", ""))) for row in rows]
    total = len(documents)
    avg_length = sum(len(tokens) for _, tokens in documents) / max(1, total) or 1.0
    document_frequency: dict[str, int] = {}
    for _, tokens in documents:
        for term in set(tokens):
            if term in query_terms:
                document_frequency[term] = document_frequency.get(term, 0) + 1

    k1, b = 1.5, 0.75
    scores: dict[str, float] = {}
    for item_id, tokens in documents:
        length = len(tokens) or 1
        frequencies: dict[str, int] = {}
        for token in tokens:
            frequencies[token] = frequencies.get(token, 0) + 1
        score = 0.0
        for term in query_terms:
            frequency = frequencies.get(term, 0)
            if not frequency:
                continue
            idf = math.log(1 + (total - document_frequency.get(term, 0) + 0.5) / (document_frequency.get(term, 0) + 0.5))
            score += idf * (frequency * (k1 + 1)) / (
                frequency + k1 * (1 - b + b * length / avg_length)
            )
        if score > 0:
            scores[item_id] = score
    return scores


def _normalise(values: dict[str, float]) -> dict[str, float]:
    if not values:
        return {}
    peak = max(values.values()) or 1.0
    return {key: value / peak for key, value in values.items()}


def _result_row(row: dict[str, Any], score: float, similarity: float, lexical: float) -> dict[str, Any]:
    metadata = row.get("metadata") or {}
    pages = metadata.get("pages") or ""
    page_numbers = [int(page) for page in str(pages).split(",") if str(page).strip().isdigit()]
    return {
        "chunkId": row["id"],
        "text": row.get("text", ""),
        "documentId": metadata.get("documentId", ""),
        "documentName": metadata.get("documentName", ""),
        "tenderId": metadata.get("tenderId", ""),
        "pageStart": int(metadata.get("pageStart") or 1),
        "pageEnd": int(metadata.get("pageEnd") or metadata.get("pageStart") or 1),
        "pages": page_numbers or [int(metadata.get("pageStart") or 1)],
        "sectionTitle": metadata.get("sectionTitle", ""),
        "sectionType": metadata.get("sectionType", "other"),
        "chunkType": metadata.get("chunkType", "text"),
        "chunkIndex": int(metadata.get("chunkIndex") or 0),
        "score": round(float(score), 4),
        "similarity": round(float(similarity), 4),
        "lexicalScore": round(float(lexical), 4),
    }


def search(
    query: str,
    owner: str,
    *,
    tender_id: str | None = None,
    document_ids: list[str] | None = None,
    section_types: list[str] | None = None,
    top_k: int | None = None,
    hybrid: bool | None = None,
    min_score: float | None = None,
) -> dict[str, Any]:
    """Returns ranked chunks with scores and a description of the retrieval run."""
    question = (query or "").strip()
    if not question:
        raise ValueError("query is required")
    started = time.time()
    top_k = max(1, min(top_k or config.RAG_TOP_K, 25))
    use_hybrid = config.RAG_HYBRID if hybrid is None else bool(hybrid)
    threshold = config.RAG_MIN_SCORE if min_score is None else float(min_score)

    store = get_vector_store()
    embeddings = get_embedding_service()
    where = build_where(owner, tender_id, document_ids, section_types)

    try:
        query_vector = embeddings.embed_query(question)
    except EmbeddingError as exc:
        raise VectorStoreError(f"Could not embed the question: {exc}") from exc

    try:
        semantic_rows = store.query(
            query_vector,
            max(top_k * config.RAG_CANDIDATE_MULTIPLIER, top_k),
            where,
        )
    except Exception as exc:  # noqa: BLE001
        raise VectorStoreError(f"Vector search failed: {exc}") from exc

    rows: list[dict[str, Any]] = list(semantic_rows)
    semantic_ids = {row["id"] for row in semantic_rows}

    lexical_scores: dict[str, float] = {}
    if use_hybrid:
        try:
            candidates = store.get_where(where, include_documents=True)[: config.RAG_LEXICAL_CANDIDATES]
        except Exception:  # noqa: BLE001 - lexical stage is optional
            candidates = []
        lexical_scores = _bm25_scores(tokenize_query(question), candidates)
        by_id = {candidate["id"]: candidate for candidate in candidates}
        for item_id in lexical_scores:
            if item_id not in semantic_ids and item_id in by_id:
                rows.append(by_id[item_id])

    normalised_lexical = _normalise(lexical_scores)
    results: list[dict[str, Any]] = []
    for row in rows:
        similarity = float(row.get("similarity") or 0.0)
        lexical = normalised_lexical.get(row["id"], 0.0)
        if use_hybrid:
            score = 0.72 * similarity + 0.28 * lexical
            if row["id"] not in semantic_ids:
                score *= 0.85  # lexical-only hits rank slightly below vector matches
        else:
            score = similarity
        if score < threshold:
            continue
        results.append(_result_row(row, score, similarity, lexical))

    results.sort(key=lambda item: (-item["score"], item["documentName"], item["pageStart"]))
    results = results[:top_k]

    return {
        "query": question,
        "topK": top_k,
        "hybrid": use_hybrid,
        "minScore": threshold,
        "filters": {
            "tenderId": tender_id or None,
            "documentIds": document_ids or None,
            "sectionTypes": section_types or None,
        },
        "embedding": embeddings.describe(),
        "total": len(results),
        "durationMs": int((time.time() - started) * 1000),
        "results": results,
    }
