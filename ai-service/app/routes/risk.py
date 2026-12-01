"""Internal risk-assessment endpoints (Phase 6).

Only the Node API calls these routes; it has already verified tender ownership.
`owner` is therefore a trusted scope value and is applied as a vector metadata
filter for every retrieval probe.
"""
from __future__ import annotations

import re
from typing import Any

from fastapi import APIRouter, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app import config
from risk.engine import (
    RiskAnalysisError,
    RiskServiceError,
    analyze_tender,
    risk_capabilities,
)

router = APIRouter(prefix="/api/risk", tags=["risk"])

_OBJECT_ID = re.compile(r"^[a-f0-9]{24}$", re.I)


def _check_internal_key(provided: str | None) -> None:
    if config.INTERNAL_API_KEY and provided != config.INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")


def _require_id(value: str | None, field: str) -> str:
    text = str(value or "").strip()
    if not _OBJECT_ID.match(text):
        raise HTTPException(status_code=400, detail=f"{field} must be a 24-character hex id")
    return text


class TenderPayload(BaseModel):
    title: str = ""
    referenceNumber: str = ""
    buyer: str = ""
    category: str = ""
    estimatedValue: float = 0
    currency: str = "USD"
    submissionDeadline: str | None = None
    createdAt: str | None = None


class DocumentPayload(BaseModel):
    documentId: str
    documentName: str = "Document"
    pageCount: int = 0
    extractionVersion: int = 0


class PagePayload(BaseModel):
    documentId: str
    pageNumber: int = Field(default=1, ge=1)
    text: str = ""


class AnalyzeRequest(BaseModel):
    owner: str
    tenderId: str
    analysisVersion: int = Field(default=1, ge=1)
    tender: TenderPayload = TenderPayload()
    documents: list[DocumentPayload] = []
    pages: list[PagePayload] = []
    weights: dict[str, float] | None = None
    topK: int | None = Field(default=None, ge=1, le=25)


@router.get("/capabilities")
def capabilities():
    return risk_capabilities()


@router.post("/analyze")
async def analyze(payload: AnalyzeRequest, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    owner = _require_id(payload.owner, "owner")
    tender_id = _require_id(payload.tenderId, "tenderId")
    if len(payload.pages) > config.MAX_PAGES_REPORTED:
        raise HTTPException(
            status_code=400,
            detail=f"At most {config.MAX_PAGES_REPORTED} pages can be analysed in one request",
        )
    if len(payload.documents) > 500:
        raise HTTPException(status_code=400, detail="Too many documents in one analysis request")

    document_ids = set()
    for document in payload.documents:
        document_ids.add(_require_id(document.documentId, "documentId"))
    clean_pages: list[dict[str, Any]] = []
    seen_pages: set[tuple[str, int]] = set()
    for page in payload.pages:
        document_id = _require_id(page.documentId, "page.documentId")
        if document_id not in document_ids:
            continue
        key = (document_id, page.pageNumber)
        if key in seen_pages:
            continue
        seen_pages.add(key)
        clean_pages.append(page.model_dump())

    body = {
        "owner": owner,
        "tenderId": tender_id,
        "analysisVersion": payload.analysisVersion,
        "tender": {**payload.tender.model_dump(), "createdAt": payload.tender.createdAt},
        "documents": [document.model_dump() for document in payload.documents],
        "pages": clean_pages,
        "weights": payload.weights,
    }

    try:
        return await run_in_threadpool(lambda: analyze_tender(body))
    except RiskServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except RiskAnalysisError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 - never leak a stack trace to Node
        raise HTTPException(
            status_code=500, detail=f"Risk analysis failed: {str(exc)[:200]}"
        ) from exc
