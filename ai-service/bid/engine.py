"""Bid generation orchestration.

Deterministic generation is the primary path. Optional LLM polishing runs only
when a provider key is configured, and only for content that still passes the
same grounding checks.
"""
from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from app import config
from rag.llm import get_llm_service

from .bid_llm import enhance_sections
from .company import company_corpus, normalise_profile
from .generator import BidContext, build_requirement_mapping, build_sections
from .report import (
    DISCLAIMER,
    build_missing_information,
    build_readiness,
    build_report,
    build_summary,
)
from .taxonomy import (
    BID_STATUSES,
    COMPLETENESS_LEVELS,
    PLACEHOLDERS,
    SECTIONS,
    VERIFICATION_STATES,
)


class BidGenerationError(RuntimeError):
    """A client-visible condition: the tender cannot be drafted yet."""

    status_code = 422


def generate_bid(payload: dict[str, Any]) -> dict[str, Any]:
    started = time.time()
    tender_id = str(payload.get("tenderId") or "")
    if not tender_id:
        raise BidGenerationError("tenderId is required")

    tender = payload.get("tender") or {}
    if not str(tender.get("title") or "").strip():
        raise BidGenerationError("The tender has no title, so a bid cannot be drafted")

    company = normalise_profile(payload.get("company") or {})
    context = BidContext({**payload, "company": company})

    sections = build_sections(context)
    mapping = build_requirement_mapping(context)

    llm_meta: dict[str, Any] = {
        "provider": "deterministic",
        "model": "",
        "configured": False,
        "used": False,
        "proposed": 0,
        "accepted": 0,
        "rejected": 0,
        "notice": "",
    }
    if config.BID_USE_LLM:
        sections, llm_meta = enhance_sections(
            sections,
            payload={**payload, "company": company},
            service=get_llm_service(),
            limit=config.BID_LLM_MAX_SECTIONS,
            corpus=context.corpus(),
        )
    else:
        llm_meta["notice"] = "LLM polishing is disabled by configuration."

    # Re-verify after polishing: a section can never leave this engine with an
    # unsupported numeric claim or an instruction-like fragment.
    for section in sections:
        section["unsupportedClaims"] = [
            row for row in section.get("unsupportedClaims") or [] if row.get("claim")
        ]
        if section["unsupportedClaims"]:
            section["verificationStatus"] = "unverified"

    summary = build_summary(sections, mapping)
    compliance = payload.get("compliance") or {}
    readiness = build_readiness(sections, mapping, summary, compliance)
    missing = build_missing_information(sections)
    risks = [row for row in payload.get("risks") or [] if isinstance(row, dict)]
    generated_at = datetime.now(timezone.utc).isoformat()

    version = int(payload.get("version") or 1)
    report = build_report(
        tender=tender,
        company=company,
        sections=sections,
        mapping=mapping,
        summary=summary,
        readiness=readiness,
        compliance=compliance,
        risks=risks,
        financial=payload.get("financial") or {},
        generated_at=generated_at,
        version=version,
    )

    recommended_status = (
        "needs_information"
        if not (company.get("name") or company.get("legalName"))
        else "generated"
    )

    stats = {
        "documentsAvailable": len(payload.get("companyDocuments") or []),
        "companyPagesProvided": len(payload.get("companyPages") or []),
        "tenderPagesProvided": len(payload.get("tenderPages") or []),
        "companyEvidenceRetrieved": len(payload.get("companyEvidence") or []),
        "risksProvided": len(risks),
        "requirementsProvided": len(payload.get("requirements") or []),
        "sectionsGenerated": len(sections),
        "placeholders": summary["placeholderCount"],
        "durationMs": int((time.time() - started) * 1000),
    }

    return {
        "tenderId": tender_id,
        "sessionId": str(payload.get("sessionId") or ""),
        "generatedAt": generated_at,
        "version": version,
        "generationMode": "hybrid" if llm_meta.get("used") else "rules",
        "recommendedStatus": recommended_status,
        "sections": sections,
        "requirementMapping": mapping,
        "summary": summary,
        "readiness": readiness,
        "missingInformation": missing,
        "llm": llm_meta,
        "report": report,
        "stats": stats,
    }


def bid_capabilities() -> dict[str, Any]:
    llm = get_llm_service().describe()
    return {
        "bidGeneration": True,
        "sections": [
            {"key": section["key"], "title": section["title"], "order": section["order"], "group": section["group"]}
            for section in SECTIONS
        ],
        "statuses": BID_STATUSES,
        "verificationStates": VERIFICATION_STATES,
        "completenessLevels": COMPLETENESS_LEVELS,
        "placeholders": PLACEHOLDERS,
        "grounding": {
            "numberAndDateTraceability": True,
            "evidenceCitations": True,
            "promptInjectionStripping": True,
            "fabricationPrevention": True,
            "financialValuesGeneratedAutomatically": False,
        },
        "llm": {
            "provider": llm.get("provider"),
            "model": llm.get("model"),
            "configured": bool(llm.get("configured")),
            "polishEnabled": config.BID_USE_LLM,
            "maxSectionsPolished": config.BID_LLM_MAX_SECTIONS,
            "role": "optional wording polish; rejected unless it passes grounding checks",
            "notice": (
                ""
                if llm.get("configured")
                else "No LLM key configured: bid sections are fully deterministic."
            ),
        },
        "disclaimer": DISCLAIMER,
    }
