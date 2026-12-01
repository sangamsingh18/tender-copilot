"""Internal RAG endpoints (indexing, retrieval, grounded answers).

Called only by the Node.js API, which has already verified that the requesting
user owns the tender/document. `owner` is therefore a trusted scope value and is
always applied as a vector metadata filter.
"""
from __future__ import annotations

import json
import re
from typing import Any, Literal

from fastapi import APIRouter, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app import config
from rag.embeddings import get_embedding_service
from rag.indexing import (
    IndexingError,
    delete_document_vectors,
    delete_tender_vectors,
    index_document,
    index_stats,
)
from rag.llm import get_llm_service
from rag.pipeline import answer_question, answer_stream, search_chunks
from rag.vector_store import VectorStoreError, get_vector_store

router = APIRouter(prefix="/api/rag", tags=["rag"])

_OBJECT_ID = re.compile(r"^[a-f0-9]{24}$", re.I)


def _check_internal_key(provided: str | None) -> None:
    if config.INTERNAL_API_KEY and provided != config.INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")


def _require_id(value: str | None, field: str) -> str:
    text = str(value or "").strip()
    if not _OBJECT_ID.match(text):
        raise HTTPException(status_code=400, detail=f"{field} must be a 24-character hex id")
    return text


class PagePayload(BaseModel):
    pageNumber: int = Field(ge=1)
    text: str = ""


class SectionPayload(BaseModel):
    title: str = ""
    type: str = "other"
    startPage: int = Field(default=1, ge=1)
    endPage: int = Field(default=1, ge=1)
    key: str = ""


class TablePayload(BaseModel):
    pageNumber: int = Field(default=1, ge=1)
    index: int = 0
    rows: list[list[str]] = []


# Company knowledge-base files have no tenderId, so indexing accepts an empty one.
class IndexRequest(BaseModel):
    documentId: str
    tenderId: str
    owner: str
    documentName: str = "Document"
    extractionVersion: int = Field(default=1, ge=1)
    pages: list[PagePayload] = []
    sections: list[SectionPayload] = []
    tables: list[TablePayload] = []
    force: bool = False


class SearchRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    owner: str
    tenderId: str | None = None
    documentIds: list[str] | None = None
    sectionTypes: list[str] | None = None
    topK: int | None = Field(default=None, ge=1, le=25)
    hybrid: bool | None = None
    minScore: float | None = Field(default=None, ge=0, le=1)


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=8000)


class AnswerRequest(BaseModel):
    question: str = Field(min_length=2, max_length=2000)
    owner: str
    tenderId: str | None = None
    documentIds: list[str] | None = None
    sectionTypes: list[str] | None = None
    history: list[HistoryMessage] = []
    topK: int | None = Field(default=None, ge=1, le=25)
    hybrid: bool | None = None


@router.get("/capabilities")
def capabilities():
    embeddings = get_embedding_service()
    llm = get_llm_service()
    return {
        "rag": True,
        "chunking": {
            "chunkSize": config.CHUNK_SIZE,
            "chunkOverlap": config.CHUNK_OVERLAP,
            "maxDocumentChars": config.MAX_DOCUMENT_CHARS,
            "maxChunksPerDocument": config.MAX_CHUNKS_PER_DOCUMENT,
            "strategy": "section-page-aware",
        },
        "embedding": embeddings.describe(),
        "vectorStore": {"provider": "chromadb", **get_vector_store().healthy()},
        "retrieval": {
            "topK": config.RAG_TOP_K,
            "hybrid": config.RAG_HYBRID,
            "minScore": config.RAG_MIN_SCORE,
            "maxContextChars": config.RAG_MAX_CONTEXT_CHARS,
        },
        "llm": llm.describe(),
        "streaming": True,
    }


@router.get("/status")
def status(owner: str | None = None, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    return index_stats(owner)


@router.post("/index")
def create_index(payload: IndexRequest, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    document_id = _require_id(payload.documentId, "documentId")
    tender_id = _require_id(payload.tenderId, "tenderId") if payload.tenderId else ""
    owner = _require_id(payload.owner, "owner")
    if len(payload.pages) > config.MAX_PAGES_REPORTED:
        raise HTTPException(
            status_code=400,
            detail=f"At most {config.MAX_PAGES_REPORTED} pages can be indexed in one request",
        )
    if len(payload.sections) > 500 or len(payload.tables) > 200:
        raise HTTPException(status_code=400, detail="Too many sections or tables in one request")

    body = {
        "documentId": document_id,
        "tenderId": tender_id,
        "owner": owner,
        "documentName": payload.documentName,
        "extractionVersion": payload.extractionVersion,
        "pages": [page.model_dump() for page in payload.pages],
        "sections": [section.model_dump() for section in payload.sections],
        "tables": [table.model_dump() for table in payload.tables],
    }
    try:
        return index_document(body, force=payload.force)
    except IndexingError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except VectorStoreError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/search")
def search(payload: SearchRequest, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    owner = _require_id(payload.owner, "owner")
    tender_id = _require_id(payload.tenderId, "tenderId") if payload.tenderId else None
    document_ids = [_require_id(item, "documentId") for item in (payload.documentIds or [])]
    try:
        return search_chunks(
            payload.query,
            owner,
            tender_id=tender_id,
            document_ids=document_ids or None,
            section_types=payload.sectionTypes,
            top_k=payload.topK,
            hybrid=payload.hybrid,
            min_score=payload.minScore,
        )
    except VectorStoreError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _history(payload: AnswerRequest) -> list[dict[str, Any]]:
    return [message.model_dump() for message in payload.history]


@router.post("/answer")
def answer(payload: AnswerRequest, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    owner = _require_id(payload.owner, "owner")
    tender_id = _require_id(payload.tenderId, "tenderId") if payload.tenderId else None
    document_ids = [_require_id(item, "documentId") for item in (payload.documentIds or [])]
    try:
        return answer_question(
            payload.question,
            owner,
            tender_id=tender_id,
            document_ids=document_ids or None,
            section_types=payload.sectionTypes,
            history=_history(payload),
            top_k=payload.topK,
            hybrid=payload.hybrid,
        )
    except VectorStoreError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.post("/answer/stream")
async def answer_streaming(
    payload: AnswerRequest, x_internal_api_key: str | None = Header(default=None)
):
    _check_internal_key(x_internal_api_key)
    owner = _require_id(payload.owner, "owner")
    tender_id = _require_id(payload.tenderId, "tenderId") if payload.tenderId else None
    document_ids = [_require_id(item, "documentId") for item in (payload.documentIds or [])]
    history = _history(payload)
    events = await run_in_threadpool(
        lambda: list(
            answer_stream(
                payload.question,
                owner,
                tender_id=tender_id,
                document_ids=document_ids or None,
                section_types=payload.sectionTypes,
                history=history,
                top_k=payload.topK,
                hybrid=payload.hybrid,
            )
        )
    )

    def generate():
        for event in events:
            yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )


@router.delete("/documents/{document_id}")
def remove_document(document_id: str, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    _require_id(document_id, "documentId")
    return delete_document_vectors(document_id)


@router.delete("/tenders/{tender_id}")
def remove_tender(tender_id: str, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    _require_id(tender_id, "tenderId")
    return delete_tender_vectors(tender_id)
