"""Compliance assessment orchestration.

Flow: take the extracted tender requirements (Phase 4), classify them, consolidate
duplicates, evaluate each against the bidder profile and reviewer-attached evidence,
score the result, then assemble the matrix. Optional LLM enrichment only rephrases
explanations that the deterministic evaluator already produced.
"""
from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from app import config
from rag.llm import get_llm_service
from rag.retrieval import search as retrieve
from risk.detectors import PageIndex, normalise

from .classifier import consolidate, from_chunks, from_source_requirements
from .compliance_llm import enhance_explanations
from .evaluator import evaluate_requirement
from .report import (
    DISCLAIMER,
    build_executive_summary,
    build_recommended_actions,
    build_report,
)
from .scoring import build_summary, normalise_weights
from .taxonomy import CATEGORIES, CATEGORY_ORDER, CATEGORY_QUERIES, STATUS_LABELS


class ComplianceAnalysisError(RuntimeError):
    """The tender cannot be analysed (a client-visible condition, not a crash)."""

    status_code = 422


class ComplianceServiceError(RuntimeError):
    """Retrieval is unavailable; this is not a clean tender."""

    status_code = 503


def _page_map(pages: list[dict[str, Any]]) -> dict[tuple[str, int], str]:
    result: dict[tuple[str, int], str] = {}
    for page in pages or []:
        document_id = str(page.get("documentId") or "")
        number = int(page.get("pageNumber") or 0)
        if not document_id or number < 1:
            continue
        result[(document_id, number)] = str(page.get("text") or "")
    return result


def _retrieve_fallback_chunks(owner: str, tender_id: str) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    chunks: dict[str, dict[str, Any]] = {}
    queries_run = 0
    failed = 0
    first_error = ""
    for queries in CATEGORY_QUERIES.values():
        for query in queries:
            try:
                result = retrieve(
                    query,
                    owner,
                    tender_id=tender_id,
                    top_k=config.COMPLIANCE_TOP_K,
                    min_score=config.COMPLIANCE_MIN_SCORE,
                )
            except Exception as exc:  # noqa: BLE001 - one probe must not abort the assessment
                failed += 1
                first_error = first_error or str(exc)[:200]
                continue
            queries_run += 1
            for row in result.get("results") or []:
                chunk_id = str(row.get("chunkId") or "")
                if chunk_id and chunk_id not in chunks:
                    chunks[chunk_id] = row
    if queries_run == 0 and failed:
        raise ComplianceServiceError(f"Vector retrieval is unavailable: {first_error}")
    ordered = sorted(
        chunks.values(), key=lambda item: (-float(item.get("score") or 0), item.get("pageStart") or 1)
    )[: config.COMPLIANCE_MAX_EVIDENCE_CHUNKS]
    return ordered, {"queriesRun": queries_run, "failedQueries": failed}


def _attachment_index(payload: dict[str, Any]) -> dict[str, list[dict[str, Any]]]:
    index: dict[str, list[dict[str, Any]]] = {}
    for entry in payload.get("attachments") or []:
        key = str(entry.get("dedupeKey") or "")
        if not key:
            continue
        items = [item for item in (entry.get("items") or []) if isinstance(item, dict)]
        if items:
            index[key] = items[:5]
    return index


def _category_weights(requirements: list[dict[str, Any]]) -> dict[str, float]:
    total = len(requirements) or 1
    weights: dict[str, float] = {}
    for key in CATEGORY_ORDER:
        count = sum(1 for item in requirements if item.get("category") == key)
        weights[key] = round(count / total, 4)
    return weights


def analyze_tender(payload: dict[str, Any]) -> dict[str, Any]:
    started = time.time()
    owner = str(payload.get("owner") or "")
    tender_id = str(payload.get("tenderId") or "")
    tender = payload.get("tender") or {}
    version = int(payload.get("analysisVersion") or 1)
    pages = payload.get("pages") or []
    documents = payload.get("documents") or []
    bidder = payload.get("bidder") or {}

    if not owner or not tender_id:
        raise ComplianceAnalysisError("owner and tenderId are required")

    page_index = PageIndex(pages)
    page_map = _page_map(pages)

    source_requirements = payload.get("requirements") or []
    retrieval_stats: dict[str, Any] = {"queriesRun": 0, "failedQueries": 0}
    if source_requirements:
        drafts = from_source_requirements(source_requirements, page_map)
        extraction_mode = "phase4-requirements"
    else:
        chunks, retrieval_stats = _retrieve_fallback_chunks(owner, tender_id)
        if not chunks:
            raise ComplianceAnalysisError(
                "No indexed tender content was found. Index at least one completed document and retry."
            )
        drafts = from_chunks(chunks, page_index)
        extraction_mode = "retrieval-fallback"

    if not drafts:
        raise ComplianceAnalysisError(
            "No requirement clauses could be quoted from the indexed document pages. "
            "Re-run document extraction and check that the pages contain text."
        )

    requirements, conflicts, merged = consolidate(drafts)
    attachments = _attachment_index(payload)

    evaluated: list[dict[str, Any]] = []
    for index, requirement in enumerate(requirements, start=1):
        result = evaluate_requirement(
            requirement,
            bidder=bidder,
            attachments=attachments.get(requirement["dedupeKey"], []),
            pages=page_map,
        )
        reviewed = attachments.get(requirement["dedupeKey"], [])
        item = {
            **requirement,
            "id": f"R{index:03d}",
            "sequence": index,
            "aiStatus": result["status"],
            "status": result["status"],
            "statusLabel": STATUS_LABELS.get(result["status"], result["status"]),
            "explanation": result["explanation"],
            "evidence": result["evidence"],
            "missingEvidence": result["missingEvidence"],
            "recommendedAction": result["recommendedAction"],
            "confidence": result["confidence"],
            "reviewerStatus": "pending",
            "attachments": reviewed,
            "source": "rules",
        }
        evaluated.append(item)

    llm_meta = {
        "provider": "extractive",
        "model": "",
        "configured": False,
        "used": False,
        "proposed": 0,
        "accepted": 0,
        "rejected": 0,
        "notice": "",
    }
    if config.COMPLIANCE_USE_LLM:
        evaluated, llm_meta = enhance_explanations(
            evaluated, service=get_llm_service(), limit=config.COMPLIANCE_LLM_MAX_EXPLANATIONS
        )
    else:
        llm_meta["notice"] = "LLM enrichment is disabled by configuration."

    weights = normalise_weights(payload.get("weights") or None)
    summary = build_summary(
        evaluated, weights, category_weights=_category_weights(evaluated)
    )

    counts = summary["totals"]
    stats = {
        "documentsAnalysed": len({str(item.get("sourceDocumentId")) for item in evaluated if item.get("sourceDocumentId")}),
        "documentsProvided": len(documents),
        "pagesProvided": len(pages),
        "requirementsExtracted": len(source_requirements),
        "requirementsAssessed": len(evaluated),
        "duplicatesMerged": merged,
        "conflicts": len(conflicts),
        "statuses": {
            "compliant": counts["compliant"],
            "partiallyCompliant": counts["partiallyCompliant"],
            "nonCompliant": counts["nonCompliant"],
            "needsReview": counts["needsReview"],
            "notVerifiable": counts["notVerifiable"],
        },
        "extractionMode": extraction_mode,
        "durationMs": 0,
        **retrieval_stats,
    }

    executive_summary = build_executive_summary(
        tender={**tender, "id": tender_id},
        summary=summary,
        requirements=evaluated,
        stats=stats,
    )
    actions = build_recommended_actions(evaluated)
    generated_at = datetime.now(timezone.utc).isoformat()
    stats["durationMs"] = int((time.time() - started) * 1000)

    report = build_report(
        tender={**tender, "id": tender_id},
        summary=summary,
        requirements=evaluated,
        stats=stats,
        executive_summary=executive_summary,
        actions=actions,
        analysis_version=version,
        generated_at=generated_at,
    )

    return {
        "tenderId": tender_id,
        "analysisVersion": version,
        "generatedAt": generated_at,
        "evaluationMode": "hybrid" if llm_meta.get("used") else "rules",
        "llm": llm_meta,
        "summary": summary,
        "eligibility": summary["eligibility"],
        "categories": summary["categories"],
        "requirements": evaluated,
        "conflicts": conflicts,
        "executiveSummary": executive_summary,
        "recommendedActions": actions,
        "scoring": summary["scoring"],
        "report": report,
        "stats": stats,
    }


def compliance_capabilities() -> dict[str, Any]:
    llm = get_llm_service().describe()
    return {
        "complianceAssessment": True,
        "categories": [
            {
                "key": key,
                "label": CATEGORIES[key]["label"],
                "description": CATEGORIES[key]["description"],
                "group": CATEGORIES[key]["group"],
            }
            for key in CATEGORY_ORDER
        ],
        "statuses": [
            {"key": key, "label": STATUS_LABELS[key]} for key in STATUS_LABELS
        ],
        "priorities": ["mandatory", "important", "optional"],
        "scoring": {
            "formula": (
                "overall = sum(priorityWeight x statusValue) / sum(priorityWeight) x 100; "
                "eligibility requires every mandatory requirement to be compliant"
            ),
            "defaultImportanceWeights": {"mandatory": 3, "important": 2, "optional": 1},
            "weightsConfigurable": True,
            "missingInformationCountedAsNonCompliance": False,
        },
        "evidence": {
            "sources": ["tender clause", "bidder profile", "reviewer attachment"],
            "quoteVerifiedAgainstPageText": True,
            "statusesRequiringHumanReview": ["needs_review"],
        },
        "llm": {
            "provider": llm.get("provider"),
            "model": llm.get("model"),
            "configured": bool(llm.get("configured")),
            "enrichmentEnabled": config.COMPLIANCE_USE_LLM,
            "role": "explanation-only; statuses are deterministic",
            "notice": (
                ""
                if llm.get("configured")
                else "No LLM key configured: compliance is fully deterministic."
            ),
        },
        "disclaimer": DISCLAIMER,
    }
