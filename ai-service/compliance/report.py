"""Compliance assessment narrative and report assembly."""
from __future__ import annotations

from typing import Any

from .taxonomy import STATUS_LABELS

DISCLAIMER = (
    "This compliance matrix is an automated analysis of the tender documents against the bidder "
    "information recorded in this workspace. It is not legal advice and does not replace review by "
    "qualified advisers. Verify every status against the cited page and the bidder's source documents "
    "before submitting a bid."
)


def build_executive_summary(
    *,
    tender: dict[str, Any],
    summary: dict[str, Any],
    requirements: list[dict[str, Any]],
    stats: dict[str, Any],
) -> str:
    totals = summary["totals"]
    eligibility = summary["eligibility"]
    title = tender.get("title") or "This tender"
    lines = [
        f"{title} contains {totals['total']} assessed requirement(s): "
        f"{totals['compliant']} compliant, {totals['partiallyCompliant']} partially compliant, "
        f"{totals['nonCompliant']} non-compliant, {totals['needsReview']} needing review and "
        f"{totals['notVerifiable']} not verifiable from the available bidder information.",
        f"Overall weighted compliance is {summary['overall']['score']}% and mandatory requirement "
        f"compliance is {summary['mandatoryScore']}%. Eligibility readiness: {eligibility['label']}.",
    ]
    if eligibility["blockingCount"]:
        lines.append(
            f"{eligibility['blockingCount']} mandatory requirement(s) currently block eligibility. "
            "Missing bidder evidence is reported as not verifiable, not as non-compliance; it still "
            "prevents a tender from being marked eligible."
        )
    if stats.get("conflicts"):
        lines.append(
            f"{stats['conflicts']} conflicting clause pair(s) were found and flagged for buyer clarification."
        )
    if stats.get("documentsAnalysed") == 0:
        lines.append("No indexed document was available, so no requirement could be verified.")
    return " ".join(lines)


def build_recommended_actions(requirements: list[dict[str, Any]]) -> list[dict[str, Any]]:
    actions: list[dict[str, Any]] = []
    seen: set[str] = set()

    def add(action: str, priority: str, requirement: dict[str, Any]) -> None:
        key = action.strip().lower()[:120]
        if not action or key in seen:
            return
        seen.add(key)
        actions.append(
            {
                "action": action,
                "priority": priority,
                "requirementId": requirement.get("dedupeKey"),
                "requirement": requirement.get("title"),
                "page": requirement.get("sourcePage"),
                "documentName": requirement.get("sourceDocumentName"),
            }
        )

    for item in requirements:
        status = item.get("status")
        if status == "compliant":
            continue
        priority = "critical" if item.get("priority") == "mandatory" else "high"
        if status == "non_compliant":
            add(item.get("recommendedAction") or "Resolve this non-compliance before submitting.", priority, item)
        elif status == "not_verifiable":
            add(
                item.get("recommendedAction")
                or "Provide the evidence needed to verify this requirement.",
                priority,
                item,
            )
        elif status == "needs_review":
            add(
                item.get("recommendedAction")
                or "Review this requirement and confirm the governing condition.",
                "high",
                item,
            )
        elif status == "partially_compliant":
            add(
                item.get("recommendedAction")
                or "Strengthen the evidence so this requirement is fully satisfied.",
                "medium",
                item,
            )
        if len(actions) >= 15:
            break
    return actions


def build_report(
    *,
    tender: dict[str, Any],
    summary: dict[str, Any],
    requirements: list[dict[str, Any]],
    stats: dict[str, Any],
    executive_summary: str,
    actions: list[dict[str, Any]],
    analysis_version: int,
    generated_at: str,
) -> dict[str, Any]:
    sources: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in requirements:
        key = f"{item.get('sourceDocumentId')}:{item.get('sourcePage')}"
        if key in seen:
            continue
        seen.add(key)
        sources.append(
            {
                "documentId": item.get("sourceDocumentId"),
                "documentName": item.get("sourceDocumentName"),
                "page": item.get("sourcePage"),
                "section": item.get("sectionReference"),
                "excerpt": (item.get("sourceText") or "")[:300],
            }
        )

    by_status = []
    for status, label in STATUS_LABELS.items():
        rows = [item for item in requirements if item.get("status") == status]
        by_status.append({"status": status, "label": label, "count": len(rows)})

    return {
        "generatedAt": generated_at,
        "analysisVersion": analysis_version,
        "disclaimer": DISCLAIMER,
        "tender": tender,
        "summary": summary,
        "executiveSummary": executive_summary,
        "recommendedActions": actions,
        "statusBreakdown": by_status,
        "categories": summary.get("categories", []),
        "requirements": [
            {
                "requirementId": item.get("requirementId"),
                "title": item.get("title"),
                "category": item.get("category"),
                "categoryLabel": item.get("categoryLabel"),
                "priority": item.get("priority"),
                "status": item.get("status"),
                "statusLabel": STATUS_LABELS.get(item.get("status"), item.get("status")),
                "confidence": item.get("confidence"),
                "sourceDocument": item.get("sourceDocumentName"),
                "sourcePage": item.get("sourcePage"),
                "sourceText": item.get("sourceText"),
                "explanation": item.get("explanation"),
                "missingEvidence": item.get("missingEvidence"),
                "recommendedAction": item.get("recommendedAction"),
                "reviewerStatus": item.get("reviewerStatus") or "pending",
            }
            for item in requirements
        ],
        "sources": sources,
        "statistics": stats,
    }
