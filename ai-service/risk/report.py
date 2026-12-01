"""Report assembly: executive summary, priorities, actions and citations.

The narrative is generated from the scored findings themselves. When no LLM key
is configured nothing is invented, and the wording never presents the output as
legal advice.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from .taxonomy import CATEGORIES, CATEGORY_ORDER

DISCLAIMER = (
    "This assessment is an automated analysis of the tender text for bidding risk. "
    "It is not legal advice and does not replace review by qualified legal, financial or "
    "technical advisers. Verify every finding against the cited source page before relying on it."
)


def build_executive_summary(
    *,
    tender: dict[str, Any],
    overall: dict[str, Any],
    risks: list[dict[str, Any]],
    missing: list[dict[str, Any]],
    stats: dict[str, Any],
) -> str:
    title = tender.get("title") or "This tender"
    documents = stats.get("documentsAnalysed", 0)
    chunks = stats.get("evidenceChunks", 0)
    if not risks:
        return (
            f"{title} was analysed across {chunks} retrieved passage(s) from {documents} document(s). "
            "No rule-backed risk condition was confirmed in the analysed text, so the overall risk score "
            f"is {overall['score']}/100 ({overall['levelLabel']}). This is not a clean bill of health: it means "
            "no configured risk rule matched the available text. "
            f"{len(missing)} information gap(s) were identified and should be clarified before bidding."
        )

    by_severity = {
        level: sum(1 for risk in risks if risk.get("severity") == level)
        for level in ("critical", "high", "medium", "low")
    }
    top = sorted(risks, key=lambda item: (-item["riskScore"], item["category"]))[:3]
    top_text = "; ".join(f"{risk['title']} (p. {risk['sourcePage']})" for risk in top)
    gaps = (
        f" A further {len(missing)} topic(s) had no supporting clause and are listed as missing information."
        if missing
        else ""
    )
    return (
        f"{title} was assessed from {chunks} retrieved passage(s) across {documents} document(s). "
        f"The engine confirmed {len(risks)} risk finding(s): {by_severity['critical']} critical, "
        f"{by_severity['high']} high, {by_severity['medium']} medium and {by_severity['low']} low. "
        f"The overall tender risk score is {overall['score']}/100 ({overall['levelLabel']}). "
        f"The most significant concerns are {top_text}.{gaps}"
    )


def build_high_priority_concerns(risks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    priority = [risk for risk in risks if risk.get("severity") in {"critical", "high"}]
    pool = priority or risks
    ordered = sorted(pool, key=lambda item: (-item["riskScore"], item["sourcePage"]))[:6]
    return [
        {
            "title": risk["title"],
            "category": risk["category"],
            "categoryLabel": CATEGORIES[risk["category"]]["label"],
            "severity": risk["severity"],
            "riskScore": risk["riskScore"],
            "sourceDocumentName": risk.get("sourceDocumentName", ""),
            "sourceDocumentId": risk.get("sourceDocumentId", ""),
            "sourcePage": risk.get("sourcePage", 1),
            "summary": risk.get("description", "")[:400],
            "mitigation": risk.get("mitigation", "")[:400],
        }
        for risk in ordered
    ]


def build_recommended_actions(
    risks: list[dict[str, Any]], missing: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    actions: list[dict[str, Any]] = []
    seen: set[str] = set()

    for risk in sorted(risks, key=lambda item: (-item["riskScore"], item["category"])):
        mitigation = (risk.get("mitigation") or "").strip()
        if not mitigation:
            continue
        key = mitigation.lower()[:120]
        if key in seen:
            continue
        seen.add(key)
        actions.append(
            {
                "action": mitigation[:600],
                "priority": "immediate" if risk["severity"] in {"critical", "high"} else "before submission",
                "relatedRisk": risk["title"],
                "category": risk["category"],
            }
        )
        if len(actions) >= 8:
            break

    for item in missing:
        if len(actions) >= 10:
            break
        suggestion = (item.get("suggestion") or "").strip()
        if not suggestion or suggestion.lower()[:120] in seen:
            continue
        seen.add(suggestion.lower()[:120])
        actions.append(
            {
                "action": suggestion[:600],
                "priority": "clarification",
                "relatedRisk": item.get("title", "Missing information"),
                "category": item.get("category", "documentation"),
            }
        )
    return actions


def build_sections(risks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    sections = []
    for key in CATEGORY_ORDER:
        items = [risk for risk in risks if risk["category"] == key]
        if not items:
            continue
        items.sort(key=lambda item: (-item["riskScore"], item["sourcePage"]))
        sections.append(
            {
                "key": key,
                "label": CATEGORIES[key]["label"],
                "riskCount": len(items),
                "highestScore": max(item["riskScore"] for item in items),
                "risks": [
                    {
                        "title": item["title"],
                        "severity": item["severity"],
                        "riskScore": item["riskScore"],
                        "description": item["description"],
                        "impact": item["impact"],
                        "mitigation": item["mitigation"],
                        "sourceDocumentId": item.get("sourceDocumentId", ""),
                        "sourceDocumentName": item.get("sourceDocumentName", ""),
                        "sourcePage": item.get("sourcePage", 1),
                        "sourceText": item.get("sourceText", ""),
                    }
                    for item in items
                ],
            }
        )
    return sections


def build_sources(risks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[tuple[str, int]] = set()
    sources: list[dict[str, Any]] = []
    for risk in risks:
        key = (risk.get("sourceDocumentId", ""), int(risk.get("sourcePage") or 1))
        if key in seen:
            continue
        seen.add(key)
        sources.append(
            {
                "documentId": key[0],
                "documentName": risk.get("sourceDocumentName", ""),
                "page": key[1],
                "sectionTitle": risk.get("sectionTitle", ""),
                "excerpt": (risk.get("sourceText") or "")[:400],
            }
        )
    sources.sort(key=lambda item: (item["documentName"], item["page"]))
    return sources


def build_report(
    *,
    tender: dict[str, Any],
    overall: dict[str, Any],
    categories: list[dict[str, Any]],
    risks: list[dict[str, Any]],
    missing: list[dict[str, Any]],
    scoring: dict[str, Any],
    executive_summary: str,
    high_priority: list[dict[str, Any]],
    actions: list[dict[str, Any]],
    stats: dict[str, Any],
    analysis_version: int,
    generated_at: str | None = None,
) -> dict[str, Any]:
    generated = generated_at or datetime.now(timezone.utc).isoformat()
    return {
        "generatedAt": generated,
        "analysisVersion": analysis_version,
        "disclaimer": DISCLAIMER,
        "tender": {
            "id": tender.get("id", ""),
            "title": tender.get("title", ""),
            "referenceNumber": tender.get("referenceNumber", ""),
            "buyer": tender.get("buyer", ""),
            "category": tender.get("category", ""),
            "estimatedValue": tender.get("estimatedValue", 0),
            "currency": tender.get("currency", "USD"),
            "submissionDeadline": tender.get("submissionDeadline"),
        },
        "executiveSummary": executive_summary,
        "overall": overall,
        "categories": categories,
        "sections": build_sections(risks),
        "missingInformation": missing,
        "highPriorityConcerns": high_priority,
        "recommendedActions": actions,
        "sources": build_sources(risks),
        "scoring": scoring,
        "statistics": stats,
    }
