"""Internal bid-generation endpoints (Phase 8).

Node authenticates the user, resolves ownership and passes a trusted `owner`
scope. Tender and company text is untrusted data and is never treated as
instructions.
"""
from __future__ import annotations

import re
from typing import Any

from fastapi import APIRouter, Header, HTTPException
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel, Field

from app import config
from bid.engine import BidGenerationError, bid_capabilities, generate_bid

router = APIRouter(prefix="/api/bid", tags=["bid"])

_OBJECT_ID = re.compile(r"^[a-f0-9]{24}$", re.I)


def _check_internal_key(provided: str | None) -> None:
    if config.INTERNAL_API_KEY and provided != config.INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")


def _require_id(value: str | None, field: str) -> str:
    text = str(value or "").strip()
    if not _OBJECT_ID.match(text):
        raise HTTPException(status_code=400, detail=f"{field} must be a 24-character hex id")
    return text


class CompanyPayload(BaseModel):
    id: str = ""
    name: str = ""
    legalName: str = ""
    registrationNumber: str = ""
    gstNumber: str = ""
    panNumber: str = ""
    address: str = ""
    country: str = ""
    yearEstablished: str = ""
    businessProfile: str = ""
    expertise: list[Any] = []
    financials: dict[str, Any] = {}
    experience: list[Any] = []
    certifications: list[Any] = []
    personnel: list[Any] = []
    equipment: list[Any] = []
    documentsHeld: list[Any] = []
    workforce: int = 0
    signatory: dict[str, Any] = {}
    documents: list[Any] = []


class GenerateRequest(BaseModel):
    owner: str
    tenderId: str
    sessionId: str = ""
    version: int = Field(default=1, ge=1)
    tender: dict[str, Any] = {}
    company: CompanyPayload = CompanyPayload()
    companyDocuments: list[Any] = []
    companyPages: list[Any] = []
    companyEvidence: list[Any] = []
    tenderPages: list[Any] = []
    requirements: list[Any] = []
    compliance: dict[str, Any] = {}
    risks: list[Any] = []
    financial: dict[str, Any] = {}


@router.get("/capabilities")
def capabilities():
    return bid_capabilities()


@router.post("/generate")
async def generate(payload: GenerateRequest, x_internal_api_key: str | None = Header(default=None)):
    _check_internal_key(x_internal_api_key)
    owner = _require_id(payload.owner, "owner")
    tender_id = _require_id(payload.tenderId, "tenderId")

    for label, rows, limit in (
        ("companyPages", payload.companyPages, 500),
        ("companyEvidence", payload.companyEvidence, 100),
        ("tenderPages", payload.tenderPages, 1000),
        ("requirements", payload.requirements, 1000),
        ("risks", payload.risks, 300),
        ("companyDocuments", payload.companyDocuments, 200),
    ):
        if len(rows) > limit:
            raise HTTPException(
                status_code=400, detail=f"At most {limit} {label} can be sent in one request"
            )

    body = {
        "owner": owner,
        "tenderId": tender_id,
        "sessionId": payload.sessionId,
        "version": payload.version,
        "tender": payload.tender,
        "company": payload.company.model_dump(),
        "companyDocuments": payload.companyDocuments,
        "companyPages": payload.companyPages,
        "companyEvidence": payload.companyEvidence,
        "tenderPages": payload.tenderPages,
        "requirements": payload.requirements,
        "compliance": payload.compliance,
        "risks": payload.risks,
        "financial": payload.financial,
    }

    try:
        return await run_in_threadpool(lambda: generate_bid(body))
    except BidGenerationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001 - never leak a stack trace to Node
        raise HTTPException(
            status_code=500, detail=f"Bid generation failed: {str(exc)[:200]}"
        ) from exc
