"""Risk analysis orchestration.

Flow: retrieve category-specific evidence with the existing RAG pipeline, detect
rule-backed clauses, optionally enrich with the LLM (validated), score, then
assemble the report. Missing information is reported separately and never mixed
into confirmed risk counts.
"""
from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any

from app import config
from rag.llm import get_llm_service
from rag.retrieval import search as retrieve

from .detectors import (
    PageIndex,
    detect_conflicting_deadlines,
    detect_missing_information,
    detect_rule_findings,
    detect_short_submission_window,
    normalise,
)
from .report import (
    DISCLAIMER,
    build_executive_summary,
    build_high_priority_concerns,
    build_recommended_actions,
    build_report,
)
from .risk_llm import SYSTEM_PROMPT, build_human_prompt, validate_findings
from .scoring import build_summary, normalise_weights
from .taxonomy import (
    CATEGORIES,
    CATEGORY_ORDER,
    CATEGORY_QUERIES,
    CLASSIFICATION_THRESHOLDS,
    RULES,
)


class RiskAnalysisError(RuntimeError):
    """Raised when the tender cannot be analysed (not an internal failure)."""

    status_code = 422


class RiskServiceError(RuntimeError):
    """Raised when retrieval itself is unavailable, not when the tender is clean."""

    status_code = 503


def _parse_date(value: Any):
    if not value:
        return None
    text = str(value).strip()
    if not text:
        return None
    try:
        cleaned = text.replace("Z", "+00:00")
        return datetime.fromisoformat(cleaned)
    except ValueError:
        try:
            return datetime.fromisoformat(cleaned[:10])
        except ValueError:
            return None


def _submission_window_days(tender: dict[str, Any]) -> float | None:
    deadline = _parse_date(tender.get("submissionDeadline"))
    created = _parse_date(tender.get("createdAt") or tender.get("issuedAt"))
    if not deadline or not created:
        return None
    delta = deadline - created
    return round(delta.total_seconds() / 86400, 1)


def _retrieve_evidence(owner: str, tender_id: str) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    chunks: dict[str, dict[str, Any]] = {}
    queries_run = 0
    failed_queries = 0
    durations: list[int] = []
    first_error = ""

    for queries in CATEGORY_QUERIES.values():
        for query in queries:
            try:
                result = retrieve(
                    query,
                    owner,
                    tender_id=tender_id,
                    top_k=config.RISK_TOP_K,
                    min_score=config.RISK_MIN_SCORE,
                )
            except Exception as exc:  # noqa: BLE001 - a single probe must not abort the assessment
                failed_queries += 1
                first_error = first_error or str(exc)[:200]
                continue
            queries_run += 1
            durations.append(int(result.get("durationMs") or 0))
            for row in result.get("results") or []:
                chunk_id = str(row.get("chunkId") or "")
                if chunk_id and chunk_id not in chunks:
                    chunks[chunk_id] = row

    if queries_run == 0 and failed_queries:
        raise RiskServiceError(f"Vector retrieval is unavailable: {first_error}")

    ordered = sorted(
        chunks.values(), key=lambda item: (-float(item.get("score") or 0), item.get("pageStart") or 1)
    )[: config.RISK_MAX_EVIDENCE_CHUNKS]

    return ordered, {
        "queriesRun": queries_run,
        "failedQueries": failed_queries,
        "retrievalDurationMs": sum(durations),
    }


def _dedupe_findings(findings: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], int]:
    """Collapses duplicate risks by rule key and by identical quoted evidence."""
    by_key: dict[str, dict[str, Any]] = {}
    by_quote: dict[str, str] = {}
    dropped = 0

    for finding in sorted(findings, key=lambda item: -int(item.get("riskScore") or 0)):
        dedupe_key = str(finding.get("dedupeKey") or "")
        quote_key = (
            str(finding.get("category"))
            + ":"
            + normalise(finding.get("sourceText") or "")[:180]
        )
        if dedupe_key in by_key or quote_key in by_quote:
            dropped += 1
            continue
        by_key[dedupe_key] = finding
        by_quote[quote_key] = dedupe_key

    retained = list(by_key.values())
    retained.sort(key=lambda item: (-int(item.get("riskScore") or 0), item.get("category", "")))
    return retained, dropped


def _cap_per_category(risks: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], int]:
    kept: list[dict[str, Any]] = []
    counts: dict[str, int] = {}
    truncated = 0
    for risk in risks:  # already sorted by score
        category = risk.get("category", "")
        counts[category] = counts.get(category, 0) + 1
        if counts[category] > config.RISK_MAX_RISKS_PER_CATEGORY:
            truncated += 1
            continue
        kept.append(risk)
    return kept, truncated


def _corpus_text(
    pages: list[dict[str, Any]], chunks: list[dict[str, Any]]
) -> tuple[str, bool]:
    if pages:
        parts = []
        total = 0
        for page in pages:
            text = str(page.get("text") or "")
            if not text:
                continue
            remaining = config.RISK_MAX_PAGE_CHARS - total
            if remaining <= 0:
                break
            parts.append(text[:remaining])
            total += min(len(text), remaining)
        return "\n".join(parts), True
    return "\n".join(str(chunk.get("text") or "") for chunk in chunks), False


def _llm_meta(service) -> dict[str, Any]:
    info = service.describe()
    return {
        "provider": info.get("provider", "extractive"),
        "model": info.get("model", ""),
        "configured": bool(info.get("configured")),
        "used": False,
        "proposed": 0,
        "accepted": 0,
        "rejected": 0,
        "notice": "",
    }


def _try_llm(
    *,
    service,
    tender: dict[str, Any],
    chunks: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], dict[str, Any], list[dict[str, Any]]]:
    """Runs the optional LLM enrichment. Never raises."""
    meta = _llm_meta(service)
    if not config.RISK_USE_LLM or meta["provider"] == "extractive":
        meta["notice"] = (
            "No LLM API key is configured, so this assessment uses the deterministic risk rules "
            "only. Configure GROQ_API_KEY or OPENAI_API_KEY to add model-proposed findings, which "
            "are validated against the cited passage."
        )
        return [], meta, chunks

    sources = [
        {
            **chunk,
            "pageStart": chunk.get("pageStart") or 1,
            "text": (chunk.get("text") or "")[:4000],
        }
        for chunk in chunks[:8]
    ]
    if not sources:
        meta["notice"] = "No evidence passages were available for LLM analysis."
        return [], meta, chunks

    try:
        parsed = service.complete_json(SYSTEM_PROMPT, build_human_prompt(tender, sources))
    except Exception as exc:  # noqa: BLE001 - enrichment is optional
        meta["notice"] = f"LLM enrichment was skipped: {str(exc)[:200]}"
        return [], meta, chunks

    if not parsed:
        meta["used"] = True
        meta["notice"] = "The LLM returned no usable structured findings; rule findings are used."
        return [], meta, chunks

    proposals = parsed.get("findings") if isinstance(parsed, dict) else None
    if not isinstance(proposals, list):
        meta["used"] = True
        meta["notice"] = "The LLM reply did not contain a findings list; rule findings are used."
        return [], meta, chunks

    accepted, details = validate_findings(
        proposals,
        sources,
        provider=meta["provider"],
        model=meta["model"],
        limit=config.RISK_LLM_MAX_FINDINGS,
    )
    meta.update(details)
    meta["used"] = True
    if not accepted:
        meta["notice"] = (
            "The LLM proposals could not be verified against the cited passages and were discarded."
        )
    return accepted, meta, chunks


def analyze_tender(payload: dict[str, Any]) -> dict[str, Any]:
    """Runs a full assessment and returns the persisted-ready payload."""
    started = time.time()
    owner = str(payload.get("owner") or "")
    tender_id = str(payload.get("tenderId") or "")
    tender = payload.get("tender") or {}
    analysis_version = int(payload.get("analysisVersion") or 1)
    documents = payload.get("documents") or []
    pages = payload.get("pages") or []

    if not owner or not tender_id:
        raise RiskAnalysisError("owner and tenderId are required")

    context = {
        "estimatedValue": tender.get("estimatedValue") or 0,
        "currency": tender.get("currency") or "USD",
        "submissionDeadline": tender.get("submissionDeadline"),
        "submissionWindowDays": _submission_window_days(tender),
    }
    page_index = PageIndex(pages)

    chunks, retrieval_stats = _retrieve_evidence(owner, tender_id)
    if not chunks:
        raise RiskAnalysisError(
            "No indexed tender content was found for this tender. Index at least one completed "
            "document for AI search and try again."
        )

    risks, detection_stats = detect_rule_findings(chunks, RULES, context, page_index)

    conflicting = detect_conflicting_deadlines(chunks, page_index)
    if conflicting:
        risks.append(conflicting)
    short_window = detect_short_submission_window(context, chunks, page_index)
    if short_window:
        risks.append(short_window)

    service = get_llm_service()
    llm_findings, llm_meta, llm_sources = _try_llm(
        service=service, tender=tender, chunks=chunks
    )
    risks.extend(llm_findings)

    risks, dropped_duplicates = _dedupe_findings(risks)
    risks = [risk for risk in risks if float(risk.get("confidence") or 0) >= 0.3]
    risks, truncated = _cap_per_category(risks)

    corpus, has_pages = _corpus_text(pages, chunks)
    missing = detect_missing_information(corpus, has_pages=has_pages)

    weights = normalise_weights(payload.get("weights") or None)
    summary = build_summary(
        risks,
        weights,
        analysis_mode="hybrid" if llm_meta.get("used") else "rules",
    )

    documents_analysed = len(
        {str(chunk.get("documentId")) for chunk in chunks if chunk.get("documentId")}
    )
    stats = {
        "documentsAnalysed": documents_analysed,
        "documentsProvided": len(documents),
        "pagesProvided": len(pages),
        "evidenceChunks": len(chunks),
        "sentencesScanned": detection_stats.get("sentencesScanned", 0),
        "rawMatches": detection_stats.get("rawMatches", 0),
        "duplicatesCollapsed": detection_stats.get("duplicatesCollapsed", 0),
        "duplicatesDropped": dropped_duplicates,
        "risksTruncated": truncated,
        "missingInformationCount": len(missing),
        "llmSources": len(llm_sources),
        "durationMs": 0,
        **retrieval_stats,
    }

    executive_summary = build_executive_summary(
        tender={**tender, "id": tender_id},
        overall=summary["overall"],
        risks=risks,
        missing=missing,
        stats=stats,
    )
    high_priority = build_high_priority_concerns(risks)
    actions = build_recommended_actions(risks, missing)
    generated_at = datetime.now(timezone.utc).isoformat()
    stats["durationMs"] = int((time.time() - started) * 1000)

    report = build_report(
        tender={**tender, "id": tender_id},
        overall=summary["overall"],
        categories=summary["categories"],
        risks=risks,
        missing=missing,
        scoring=summary["scoring"],
        executive_summary=executive_summary,
        high_priority=high_priority,
        actions=actions,
        stats=stats,
        analysis_version=analysis_version,
        generated_at=generated_at,
    )

    return {
        "tenderId": tender_id,
        "analysisVersion": analysis_version,
        "generatedAt": generated_at,
        "analysisMode": "hybrid" if llm_meta.get("used") else "rules",
        "llm": llm_meta,
        "overall": summary["overall"],
        "categories": summary["categories"],
        "risks": risks,
        "missingInformation": missing,
        "executiveSummary": executive_summary,
        "highPriorityConcerns": high_priority,
        "recommendedActions": actions,
        "scoring": summary["scoring"],
        "report": report,
        "stats": {
            **stats,
            "totalRisks": len(risks),
            "critical": sum(1 for risk in risks if risk["severity"] == "critical"),
            "high": sum(1 for risk in risks if risk["severity"] == "high"),
            "medium": sum(1 for risk in risks if risk["severity"] == "medium"),
            "low": sum(1 for risk in risks if risk["severity"] == "low"),
        },
    }


def risk_capabilities() -> dict[str, Any]:
    service = get_llm_service()
    llm = service.describe()
    return {
        "riskAssessment": True,
        "categories": [
            {
                "key": key,
                "label": CATEGORIES[key]["label"],
                "description": CATEGORIES[key]["description"],
                "defaultWeight": CATEGORIES[key]["weight"],
            }
            for key in CATEGORY_ORDER
        ],
        "rules": [
            {"key": rule.key, "category": rule.category, "title": rule.title}
            for rule in RULES
        ],
        "ruleCount": len(RULES),
        "classificationThresholds": [
            {"min": threshold, "level": level, "label": label}
            for threshold, level, label in CLASSIFICATION_THRESHOLDS
        ],
        "scoring": {
            "overallFormula": (
                "sum(weight x categoryScore) / sum(weight), rounded; categoryScore = "
                "0.65 x worst + 0.35 x mean; critical finding floors the overall score at 61"
            ),
            "weightsConfigurable": True,
            "missingInformationCounted": False,
        },
        "retrieval": {
            "topKPerQuery": config.RISK_TOP_K,
            "maxEvidenceChunks": config.RISK_MAX_EVIDENCE_CHUNKS,
            "maxRisksPerCategory": config.RISK_MAX_RISKS_PER_CATEGORY,
            "shortSubmissionDays": config.RISK_SHORT_SUBMISSION_DAYS,
        },
        "llm": {
            "provider": llm.get("provider"),
            "model": llm.get("model"),
            "configured": bool(llm.get("configured")),
            "enrichmentEnabled": config.RISK_USE_LLM,
            "fallback": "deterministic-rules",
            "notice": (
                ""
                if llm.get("configured")
                else "No LLM key configured: assessments use deterministic rules only."
            ),
        },
        "disclaimer": DISCLAIMER,
    }
