"""Transparent compliance scoring.

Three different figures are reported and never conflated:
  * overall compliance   - weighted share of all requirements satisfied.
  * mandatory compliance - weighted share of mandatory requirements satisfied.
  * eligibility readiness - eligible only when every mandatory requirement is
    fully compliant; NOT_VERIFIABLE and NEEDS_REVIEW both block eligibility.
"""
from __future__ import annotations

from typing import Any

from .taxonomy import (
    CATEGORIES,
    DEFAULT_IMPORTANCE_WEIGHTS,
    STATUS_VALUES,
    STATUS_LABELS,
)

BLOCKING_STATUSES = {"non_compliant", "not_verifiable", "needs_review"}


def normalise_weights(weights: dict[str, Any] | None) -> dict[str, float]:
    result = {}
    for key in ("mandatory", "important", "optional"):
        try:
            value = float((weights or {}).get(key, DEFAULT_IMPORTANCE_WEIGHTS[key]))
        except (TypeError, ValueError):
            value = float(DEFAULT_IMPORTANCE_WEIGHTS[key])
        result[key] = max(0.0, min(10.0, value))
    if sum(result.values()) <= 0:
        result = {key: float(value) for key, value in DEFAULT_IMPORTANCE_WEIGHTS.items()}
    return result


def _percentage(earned: float, total: float) -> int:
    if total <= 0:
        return 0
    return int(round(100 * earned / total))


def build_summary(
    requirements: list[dict[str, Any]],
    weights: dict[str, float],
    *,
    category_weights: dict[str, float] | None = None,
) -> dict[str, Any]:
    counts = {status: 0 for status in STATUS_VALUES}
    counts["needs_review"] = 0
    for requirement in requirements:
        status = requirement.get("status")
        counts[status] = counts.get(status, 0) + 1

    earned_total = 0.0
    weight_total = 0.0
    mandatory_earned = 0.0
    mandatory_weight = 0.0
    optional_earned = 0.0
    optional_weight = 0.0

    per_category: dict[str, dict[str, float]] = {}

    for requirement in requirements:
        priority = requirement.get("priority") or "important"
        weight = weights.get(priority, DEFAULT_IMPORTANCE_WEIGHTS["important"])
        value = STATUS_VALUES.get(requirement.get("status"), 0.0)
        earned_total += weight * value
        weight_total += weight
        if priority == "mandatory":
            mandatory_earned += weight * value
            mandatory_weight += weight
        if priority == "optional":
            optional_earned += weight * value
            optional_weight += weight

        category = requirement.get("category") or "other"
        bucket = per_category.setdefault(
            category, {"earned": 0.0, "weight": 0.0, "total": 0.0, "mandatory": 0.0, "blocking": 0.0}
        )
        bucket["earned"] += weight * value
        bucket["weight"] += weight
        bucket["total"] += 1
        if priority == "mandatory":
            bucket["mandatory"] += 1
            if requirement.get("status") in BLOCKING_STATUSES:
                bucket["blocking"] += 1

    overall = _percentage(earned_total, weight_total)
    mandatory_score = _percentage(mandatory_earned, mandatory_weight)
    optional_score = _percentage(optional_earned, optional_weight)

    blocking = [
        item
        for item in requirements
        if item.get("priority") == "mandatory" and item.get("status") in BLOCKING_STATUSES
    ]
    if not blocking:
        eligibility = "eligible"
        eligibility_label = "Eligible"
    elif all(item.get("status") == "not_verifiable" for item in blocking):
        eligibility = "incomplete_evidence"
        eligibility_label = "Eligibility not yet verifiable"
    else:
        eligibility = "not_eligible"
        eligibility_label = "Not eligible on current evidence"

    reasons = []
    for item in blocking[:8]:
        reasons.append(
            {
                "requirementId": item.get("id") or item.get("dedupeKey"),
                "title": item.get("title"),
                "status": item.get("status"),
                "statusLabel": STATUS_LABELS.get(item.get("status"), item.get("status")),
                "reason": (
                    "Mandatory requirement is not verifiable from the available evidence."
                    if item.get("status") == "not_verifiable"
                    else "Mandatory requirement is non-compliant."
                    if item.get("status") == "non_compliant"
                    else "Mandatory requirement needs human review."
                ),
            }
        )

    categories = []
    for key in CATEGORIES:
        if key not in per_category:
            continue
        bucket = per_category[key]
        score = _percentage(bucket["earned"], bucket["weight"])
        categories.append(
            {
                "key": key,
                "label": CATEGORIES[key]["label"],
                "group": CATEGORIES[key]["group"],
                "weight": round((category_weights or {}).get(key, 0.0), 4),
                "total": int(bucket["total"]),
                "mandatory": int(bucket["mandatory"]),
                "blocking": int(bucket["blocking"]),
                "score": score,
                "level": "compliant" if score >= 85 else "partial" if score >= 50 else "low",
            }
        )
    categories.sort(key=lambda row: (-row["total"], row["label"]))

    return {
        "overall": {
            "score": overall,
            "label": "Compliant" if overall >= 85 else "Partially compliant" if overall >= 50 else "Low compliance",
        },
        "mandatoryScore": mandatory_score,
        "optionalScore": optional_score,
        "eligibility": {
            "status": eligibility,
            "label": eligibility_label,
            "eligible": eligibility == "eligible",
            "blockingCount": len(blocking),
            "reasons": reasons,
        },
        "totals": {
            "total": len(requirements),
            "compliant": counts.get("compliant", 0),
            "partiallyCompliant": counts.get("partially_compliant", 0),
            "nonCompliant": counts.get("non_compliant", 0),
            "needsReview": counts.get("needs_review", 0),
            "notVerifiable": counts.get("not_verifiable", 0),
            "mandatory": sum(1 for item in requirements if item.get("priority") == "mandatory"),
            "optional": sum(1 for item in requirements if item.get("priority") == "optional"),
            "missingEvidence": sum(
                1 for item in requirements if (item.get("missingEvidence") or [])
            ),
            "reviewed": sum(
                1
                for item in requirements
                if item.get("reviewerStatus") in {"approved", "rejected", "overridden"}
            ),
        },
        "categories": categories,
        "scoring": {
            "importanceWeights": weights,
            "formula": (
                "overall = sum(priorityWeight x statusValue) / sum(priorityWeight) x 100; "
                "statusValue: compliant=1, partially_compliant=0.5, non_compliant/needs_review/"
                "not_verifiable=0. Eligibility requires every mandatory requirement to be compliant."
            ),
            "statusValues": STATUS_VALUES,
        },
    }
