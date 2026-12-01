"""RAG orchestration: retrieve, ground, generate, cite."""
from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any, Iterator

from app import config

from .llm import (
    INSUFFICIENT_ANSWER,
    LlmError,
    LlmService,
    get_llm_service,
)
from .prompt import build_context
from .retrieval import search as retrieve


def _excerpt(text: str, limit: int = 600) -> str:
    clean = " ".join(str(text or "").split())
    if len(clean) <= limit:
        return clean
    return clean[: limit - 1].rstrip() + "…"


def to_source(result: dict[str, Any], index: int) -> dict[str, Any]:
    return {
        "index": index,
        "documentId": result.get("documentId", ""),
        "documentName": result.get("documentName", ""),
        "pageStart": result.get("pageStart", 1),
        "pageEnd": result.get("pageEnd", result.get("pageStart", 1)),
        "pages": result.get("pages", []),
        "sectionTitle": result.get("sectionTitle", ""),
        "sectionType": result.get("sectionType", "other"),
        "chunkType": result.get("chunkType", "text"),
        "score": result.get("score", 0),
        "similarity": result.get("similarity", 0),
        "excerpt": _excerpt(result.get("text", "")),
    }


def _scope(tender_id: str | None, document_ids: list[str] | None) -> dict[str, Any]:
    return {"tenderId": tender_id or None, "documentIds": document_ids or []}


def search_chunks(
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
    started = time.time()
    payload = retrieve(
        query,
        owner,
        tender_id=tender_id,
        document_ids=document_ids,
        section_types=section_types,
        top_k=top_k,
        hybrid=hybrid,
        min_score=min_score,
    )
    payload["results"] = [
        {**result, "excerpt": _excerpt(result.get("text", ""))} for result in payload["results"]
    ]
    payload["durationMs"] = int((time.time() - started) * 1000)
    payload["scope"] = _scope(tender_id, document_ids)
    return payload


def answer_question(
    question: str,
    owner: str,
    *,
    tender_id: str | None = None,
    document_ids: list[str] | None = None,
    section_types: list[str] | None = None,
    history: list[dict[str, Any]] | None = None,
    top_k: int | None = None,
    hybrid: bool | None = None,
    llm: LlmService | None = None,
) -> dict[str, Any]:
    started = time.time()
    question = (question or "").strip()
    if not question:
        raise ValueError("question is required")

    retrieval = retrieve(
        question,
        owner,
        tender_id=tender_id,
        document_ids=document_ids,
        section_types=section_types,
        top_k=top_k,
        hybrid=hybrid,
    )
    results = retrieval["results"]
    trimmed_history = (history or [])[-config.RAG_MAX_HISTORY_MESSAGES :]

    base = {
        "question": question,
        "scope": _scope(tender_id, document_ids),
        "retrieval": {
            "query": retrieval["query"],
            "topK": retrieval["topK"],
            "hybrid": retrieval["hybrid"],
            "minScore": retrieval["minScore"],
            "chunksRetrieved": len(results),
            "durationMs": retrieval["durationMs"],
            "filters": retrieval["filters"],
        },
        "embedding": retrieval["embedding"],
        "generatedAt": datetime.now(timezone.utc).isoformat(),
    }

    if not results:
        return {
            **base,
            "answer": INSUFFICIENT_ANSWER,
            "insufficientEvidence": True,
            "confidence": "low",
            "citations": [],
            "llm": {
                "provider": "none",
                "model": "none",
                "fallback": False,
                "latencyMs": 0,
                "usage": {},
                "notice": "No indexed passages matched this question inside the selected scope.",
            },
            "totalLatencyMs": int((time.time() - started) * 1000),
        }

    sources = [to_source(result, index) for index, result in enumerate(results, start=1)]
    context_sources = [{**source, "text": results[source["index"] - 1]["text"]} for source in sources]
    context, included = build_context(context_sources, config.RAG_MAX_CONTEXT_CHARS)
    if not included:
        included = context_sources[:1]
        context = included[0]["text"]

    service = llm or get_llm_service()
    try:
        result = service.generate(question, context, trimmed_history, included)
    except LlmError as exc:
        return {
            **base,
            "answer": (
                "The AI answer provider is currently unavailable, so no answer was generated. "
                "The retrieved passages below are still available for review."
            ),
            "insufficientEvidence": True,
            "confidence": "low",
            "citations": [to_source(item, index) for index, item in enumerate(included, start=1)],
            "llm": {
                "provider": service.describe()["provider"],
                "model": service.describe()["model"],
                "fallback": False,
                "latencyMs": 0,
                "usage": {},
                "notice": str(exc)[:300],
                "error": True,
            },
            "totalLatencyMs": int((time.time() - started) * 1000),
        }

    citations = []
    seen: set[int] = set()
    for index in result.citation_indexes:
        if index in seen or index < 1 or index > len(included):
            continue
        seen.add(index)
        citations.append(to_source(included[index - 1], index))
    citations.sort(key=lambda item: item["index"])

    return {
        **base,
        "answer": result.answer,
        "insufficientEvidence": bool(result.insufficient) or not citations,
        "confidence": result.confidence,
        "citations": citations,
        "llm": result.describe(),
        "totalLatencyMs": int((time.time() - started) * 1000),
    }


def answer_stream(
    question: str,
    owner: str,
    *,
    tender_id: str | None = None,
    document_ids: list[str] | None = None,
    section_types: list[str] | None = None,
    history: list[dict[str, Any]] | None = None,
    top_k: int | None = None,
    hybrid: bool | None = None,
    llm: LlmService | None = None,
) -> Iterator[dict[str, Any]]:
    """Yields events: `sources`, `delta` (answer text), `done` (final metadata)."""
    started = time.time()
    question = (question or "").strip()
    if not question:
        raise ValueError("question is required")

    retrieval = retrieve(
        question,
        owner,
        tender_id=tender_id,
        document_ids=document_ids,
        section_types=section_types,
        top_k=top_k,
        hybrid=hybrid,
    )
    results = retrieval["results"]
    retrieval_meta = {
        "query": retrieval["query"],
        "topK": retrieval["topK"],
        "hybrid": retrieval["hybrid"],
        "minScore": retrieval["minScore"],
        "chunksRetrieved": len(results),
        "durationMs": retrieval["durationMs"],
        "filters": retrieval["filters"],
    }
    sources = [to_source(result, index) for index, result in enumerate(results, start=1)]
    yield {
        "type": "sources",
        "sources": sources,
        "retrieval": retrieval_meta,
        "embedding": retrieval["embedding"],
        "scope": _scope(tender_id, document_ids),
    }

    if not results:
        yield {"type": "delta", "text": INSUFFICIENT_ANSWER}
        yield {
            "type": "done",
            "answer": INSUFFICIENT_ANSWER,
            "insufficientEvidence": True,
            "confidence": "low",
            "citations": [],
            "retrieval": retrieval_meta,
            "llm": {"provider": "none", "model": "none", "fallback": False, "latencyMs": 0},
            "totalLatencyMs": int((time.time() - started) * 1000),
        }
        return

    context_sources = [{**source, "text": results[source["index"] - 1]["text"]} for source in sources]
    context, included = build_context(context_sources, config.RAG_MAX_CONTEXT_CHARS)
    service = llm or get_llm_service()
    trimmed_history = (history or [])[-config.RAG_MAX_HISTORY_MESSAGES :]

    buffer: list[str] = []
    provider_info = service.describe()
    try:
        for delta in service.stream(question, context or "", trimmed_history, included):
            buffer.append(delta)
            yield {"type": "delta", "text": delta}
        answer = "".join(buffer).strip() or INSUFFICIENT_ANSWER
        marker_indexes = service.citations_from_text(answer)
        if not marker_indexes:
            marker_indexes = [source["index"] for source in included[:3]]
        citations = [
            to_source(included[index - 1], index)
            for index in marker_indexes
            if 1 <= index <= len(included)
        ]
        citations.sort(key=lambda item: item["index"])
        yield {
            "type": "done",
            "answer": answer,
            "insufficientEvidence": not citations,
            "confidence": "high" if len(citations) >= 2 else "medium" if citations else "low",
            "citations": citations,
            "retrieval": retrieval_meta,
            "llm": {
                "provider": provider_info["provider"],
                "model": provider_info["model"],
                "fallback": provider_info["fallback"],
                "latencyMs": int((time.time() - started) * 1000),
                "notice": provider_info.get("notice", ""),
            },
            "totalLatencyMs": int((time.time() - started) * 1000),
        }
    except LlmError as exc:
        yield {
            "type": "error",
            "error": "The AI answer provider is unavailable.",
            "details": str(exc)[:300],
            "sources": sources,
        }
