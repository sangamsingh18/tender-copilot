"""Internal compliance-assessment endpoints (Phase 7).

Node has already authenticated the user and resolved tender ownership, so `owner`
is a trusted vector-scope value. Tender text is untrusted data and never treated
as instructions.
"""
from __future__ import annotations

import re
from typing import Any

from fastapi import APIRouter, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app import config
from compliance.engine import (
    ComplianceAnalysisError,
    ComplianceServiceError,
    analyze_tender,
    compliance_capabilities,
)

router = APIRouter(prefix="/api/compliance", tags=["compliance"])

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


class DocumentPayload(BaseModel):
    documentId: str
    documentName: str = "Document"
    pageCount: int = 0
    extractionVersion: int = 0


class PagePayload(BaseModel):
    documentId: str
    pageNumber: int = Field(default=1, ge=1)
    text: str = ""


class RequirementPayload(BaseModel):
    id: str = ""
    title: str = ""
    description: str = ""
    documentId: str = ""
    documentName: str = "Document"
    sourcePage: int = Field(default=1, ge=1)
    sourceText: str = ""
    sectionTitle: str = ""
    mandatory: str = "unspecified"
    confidence: float = 0


class AttachmentPayload(BaseModel):
    documentId: str = ""
    documentName: str = ""
    page: int = Field(default=0, ge=0)
    text: str = ""
    label: str = ""


class AttachmentGroup(BaseModel):
    dedupeKey: str
    items: list[AttachmentPayload] = []


class WeightsPayload(BaseModel):
    mandatory: float = 3
    important: float = 2
    optional: float = 1


class BidderPayload(BaseModel):
    companyName: str = ""
    registrationNumber: str = ""
    taxId: str = ""
    yearsExperience: float | None = None
    annualTurnover: float | None = None
    currency: str = ""
    workforce: int | None = None
    certifications: list[Any] = []
    licences: list[Any] = []
    keyPersonnel: list[Any] = []
    equipment: list[Any] = []
    documents: list[Any] = []
    acceptsTenderTerms: bool = False
    notes: str = ""


class AnalyzeRequest(BaseModel):
    owner: str
    tenderId: str
    analysisVersion: int = Field(default=1, ge=1)
    tender: TenderPayload = TenderPayload()
    documents: list[DocumentPayload] = []
    pages: list[PagePayload] = []
    requirements: list[RequirementPayload] = []
    bidder: BidderPayload = BidderPayload()
    attachments: list[AttachmentGroup] = []
    weights: WeightsPayload | None = None


@router.get("/capabilities")
def capabilities():
    return compliance_capabilities()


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
    if len(payload.requirements) > 1000:
        raise HTTPException(status_code=400, detail="Too many requirements in one request")
    if len(payload.documents) > 500:
        raise HTTPException(status_code=400, detail="Too many documents in one analysis request")

    document_ids = {_require_id(document.documentId, "documentId") for document in payload.documents}
    seen_pages: set[tuple[str, int]] = set()
    clean_pages: list[dict[str, Any]] = []
    for page in payload.pages:
        document_id = _require_id(page.documentId, "page.documentId")
        if document_id not in document_ids:
            continue
        key = (document_id, page.pageNumber)
        if key in seen_pages:
            continue
        seen_pages.add(key)
        clean_pages.append(page.model_dump())

    clean_requirements = []
    for requirement in payload.requirements:
        document_id = _require_id(requirement.documentId, "requirement.documentId")
        if document_id not in document_ids:
            continue
        clean_requirements.append({**requirement.model_dump(), "documentId": document_id})

    attachments = []
    for group in payload.attachments:
        items = []
        for item in group.items:
            if item.documentId and item.documentId not in document_ids:
                continue
            items.append(item.model_dump())
        attachments.append({"dedupeKey": group.dedupeKey, "items": items})

    body = {
        "owner": owner,
        "tenderId": tender_id,
        "analysisVersion": payload.analysisVersion,
        "tender": payload.tender.model_dump(),
        "documents": [document.model_dump() for document in payload.documents],
        "pages": clean_pages,
        "requirements": clean_requirements,
        "bidder": payload.bidder.model_dump(),
        "attachments": attachments,
        "weights": payload.weights.model_dump() if payload.weights else None,
    }

    try:
        return await run_in_threadpool(lambda: analyze_tender(body))
    except ComplianceServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except ComplianceAnalysisError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 - never leak a stack trace to Node
        raise HTTPException(
            status_code=500, detail=f"Compliance analysis failed: {str(exc)[:200]}"
        ) from exc
