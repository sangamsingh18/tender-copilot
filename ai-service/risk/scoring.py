"""Transparent risk scoring.

Scores are computed from the rule's base severity plus documented modifiers
extracted from the literal clause text (percentages, day counts, amounts). The
LLM never supplies the number that drives the overall assessment; it can only
add findings, which are then scored by this module.
"""
from __future__ import annotations

import re
from typing import Any

from .taxonomy import CATEGORIES, CATEGORY_ORDER, CLASSIFICATION_THRESHOLDS, Rule

_NUMBER = re.compile(r"(\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)")
_PERCENT = re.compile(r"(\d+(?:\.\d+)?)\s*%")
_DAYS = re.compile(r"(\d{1,4})\s*(?:calendar\s+|working\s+)?days?\b", re.I)
_MONTHS = re.compile(r"(\d{1,2})\s*months?\b", re.I)
_YEARS = re.compile(r"(\d{1,2})\s*years?\b", re.I)
_POINTS = re.compile(r"(\d{1,3})\s*points?\b", re.I)
_DAYS_PER_WEEK = re.compile(r"(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:per|/)\s*week", re.I)
_DAYS_PER_DAY = re.compile(r"(\d+(?:\.\d+)?)\s*(?:%|percent)\s*(?:per|/)\s*(?:calendar\s+)?day", re.I)
_AMOUNT = re.compile(
    r"(?:USD|EUR|GBP|INR|AUD|CAD|AED|\$|€|£)\s*([\d,]+(?:\.\d+)?)|([\d,]+(?:\.\d+)?)\s*(?:USD|EUR|GBP|INR|AUD|CAD|AED)",
    re.I,
)
_CAP_WORDS = ("cap", "maximum", "not exceed", "aggregate limit", "limited to", "ceiling")


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def severity_for(score: int) -> str:
    if score >= 80:
        return "critical"
    if score >= 61:
        return "high"
    if score >= 41:
        return "medium"
    return "low"


def classification_for(score: int) -> tuple[str, str]:
    for threshold, level, label in CLASSIFICATION_THRESHOLDS:
        if score >= threshold:
            return level, label
    return "low", "Low Risk"


def first_number(pattern: re.Pattern[str], text: str) -> float | None:
    match = pattern.search(text or "")
    if not match:
        return None
    try:
        return float(match.group(1).replace(",", ""))
    except (TypeError, ValueError):
        return None


def percentage_in(text: str) -> float | None:
    return first_number(_PERCENT, text)


def amount_in(text: str) -> float | None:
    match = _AMOUNT.search(text or "")
    if not match:
        return None
    raw = match.group(1) or match.group(2) or ""
    try:
        return float(raw.replace(",", ""))
    except ValueError:
        return None


def primary_number(rule: Rule, sentence: str) -> float | None:
    if rule.number_unit == "days":
        return first_number(_DAYS, sentence)
    if rule.number_unit == "months":
        return first_number(_MONTHS, sentence)
    if rule.number_unit == "years":
        return first_number(_YEARS, sentence)
    if rule.number_unit == "points":
        return first_number(_POINTS, sentence)
    return None


def adjust_risk(rule: Rule, sentence: str, context: dict[str, Any]) -> tuple[int, list[str], float]:
    """Returns (score, human-readable factors, confidence)."""
    score = float(rule.base_score)
    factors: list[str] = [f"Base score for the rule: {rule.base_score}"]
    confidence = rule.confidence
    text = sentence or ""

    if re.search(r"\d", text) or "%" in text:
        confidence += 0.06
    if len(text) >= 60:
        confidence += 0.06
    if len(text) < 30:
        confidence -= 0.08

    if rule.key == "bid_security":
        amount = amount_in(text)
        estimated = float(context.get("estimatedValue") or 0)
        if amount:
            factors.append(f"Security amount stated: {amount:,.0f}")
            confidence += 0.08
            if estimated > 0:
                share = amount / estimated * 100
                if share >= 5:
                    score += 12
                    factors.append(f"Security is {share:.1f}% of the estimated contract value (above 5%)")
                elif share >= 2:
                    score += 6
                    factors.append(f"Security is {share:.1f}% of the estimated contract value (above 2%)")
            elif amount >= 50_000:
                score += 6
                factors.append("Security amount is large in absolute terms")

    if rule.key == "retention":
        pct = percentage_in(text)
        if pct is not None:
            confidence += 0.06
            factors.append(f"Retention rate: {pct:g}%")
            if pct >= 10:
                score += 15
                factors.append("Retention of 10% or more materially delays cash collection")
            elif pct >= 5:
                score += 7
                factors.append("Retention of 5% or more delays cash collection")

    if rule.key == "payment_delay":
        days = first_number(_DAYS, text)
        if days is not None:
            confidence += 0.06
            factors.append(f"Payment period: {days:g} days")
            if days >= 90:
                score += 18
                factors.append("Payment period of 90 days or more requires significant financing")
            elif days >= 60:
                score += 12
                factors.append("Payment period of 60 days or more exceeds common practice")
            elif days >= 45:
                score += 6
                factors.append("Payment period above 45 days exceeds the common 30-day standard")

    if rule.key == "liquidated_damages":
        per_week = first_number(_DAYS_PER_WEEK, text)
        per_day = first_number(_DAYS_PER_DAY, text)
        lower = text.lower()
        capped = any(word in lower for word in _CAP_WORDS)
        if per_week is not None:
            confidence += 0.06
            factors.append(f"Liquidated damages: {per_week:g}% per week")
            if per_week >= 1:
                score += 10
                factors.append("Rate of 1% or more per week is severe")
        if per_day is not None:
            confidence += 0.06
            factors.append(f"Liquidated damages: {per_day:g}% per day")
            if per_day >= 0.1:
                score += 10
                factors.append("Daily rate of 0.1% or more accumulates quickly")
        if not capped:
            score += 8
            factors.append("No aggregate cap on liquidated damages is stated in the clause")
        else:
            factors.append("The clause states a cap on damages")

    if rule.key == "warranty_long":
        months = first_number(_MONTHS, text)
        if months is not None:
            confidence += 0.06
            factors.append(f"Warranty period: {months:g} months")
            if months >= 24:
                score += 12
                factors.append("Warranty of 24 months or more doubles the usual defects period")
            elif months >= 18:
                score += 6
                factors.append("Warranty longer than 18 months exceeds the usual 12-month period")

    if rule.key == "defect_liability":
        months = first_number(_MONTHS, text)
        if months is not None:
            confidence += 0.04
            factors.append(f"Defect liability period: {months:g} months")
            if months >= 24:
                score += 10
                factors.append("Defect liability of 24 months or more is a long tail obligation")

    if rule.key == "experience_requirement":
        years = first_number(_YEARS, text)
        if years is not None:
            confidence += 0.06
            factors.append(f"Minimum experience: {years:g} years")
            if years >= 10:
                score += 14
                factors.append("Ten or more years of experience is a restrictive threshold")
            elif years >= 8:
                score += 8
                factors.append("Eight or more years of experience is a high threshold")

    if rule.key == "technical_score_threshold":
        points = first_number(_POINTS, text)
        if points is not None:
            confidence += 0.06
            factors.append(f"Minimum technical score: {points:g} points")
            if points >= 70:
                score += 8
                factors.append("A pass mark of 70 or above is demanding")

    if rule.key == "short_completion_period":
        days = first_number(_DAYS, text)
        if days is not None:
            confidence += 0.06
            factors.append(f"Completion period: {days:g} days")
            if days <= 60:
                score += 14
                factors.append("Completion in 60 days or less is highly compressed")
            elif days <= 90:
                score += 8
                factors.append("Completion in 90 days or less is compressed")

    if rule.key == "short_submission_window":
        window = context.get("submissionWindowDays")
        if isinstance(window, (int, float)):
            factors.append(f"Days between tender creation and deadline: {window:g}")
            if window <= 7:
                score += 18
                factors.append("One week or less to prepare the bid")
            elif window <= 14:
                score += 12
                factors.append("Two weeks or less to prepare the bid")
            elif window <= 21:
                score += 6
                factors.append("Three weeks or less to prepare the bid")

    if rule.key == "broad_indemnity":
        lower = text.lower()
        if "consequential" in lower or "without limit" in lower or "all claims" in lower:
            score += 8
            factors.append("Indemnity extends to consequential loss or all claims")

    if rule.key == "buyer_jurisdiction":
        if "exclusive" in text.lower():
            score += 6
            factors.append("Jurisdiction is stated as exclusive")

    if rule.key == "service_level_commitment":
        uptime = re.search(r"(\d{2,3}(?:\.\d+)?)\s*%\s*(?:uptime|availability)", text, re.I)
        if uptime:
            value = float(uptime.group(1))
            factors.append(f"Availability target: {value:g}%")
            if value >= 99.9:
                score += 8
                factors.append("99.9% availability or higher is an exacting service level")

    return int(round(clamp(score, 1, 100))), factors, clamp(confidence, 0.3, 0.95)


def category_score(risks: list[dict[str, Any]]) -> int:
    if not risks:
        return 0
    scores = [float(risk.get("riskScore") or 0) for risk in risks]
    # Weighted toward the worst finding: one critical clause dominates a category.
    return int(round(clamp(0.65 * max(scores) + 0.35 * (sum(scores) / len(scores)), 0, 100)))


def normalise_weights(raw: dict[str, Any] | None) -> dict[str, float]:
    weights: dict[str, float] = {}
    for key, meta in CATEGORIES.items():
        default = float(meta["weight"])
        value = default
        if raw and key in raw:
            try:
                value = float(raw[key])
            except (TypeError, ValueError):
                value = default
        weights[key] = round(clamp(value, 0.0, 1.0), 4)
    if sum(weights.values()) <= 0:
        return {key: float(meta["weight"]) for key, meta in CATEGORIES.items()}
    return weights


def build_summary(
    risks: list[dict[str, Any]],
    weights: dict[str, float],
    *,
    analysis_mode: str,
) -> dict[str, Any]:
    """Builds category scores, the overall score and its explanation."""
    by_category: dict[str, list[dict[str, Any]]] = {key: [] for key in CATEGORY_ORDER}
    for risk in risks:
        if risk.get("category") in by_category:
            by_category[risk["category"]].append(risk)

    category_rows = []
    scores: dict[str, float] = {}
    for key in CATEGORY_ORDER:
        items = by_category[key]
        score = category_score(items)
        scores[key] = score
        level, label = classification_for(score)
        category_rows.append(
            {
                "key": key,
                "label": CATEGORIES[key]["label"],
                "description": CATEGORIES[key]["description"],
                "weight": weights[key],
                "score": score,
                "level": level,
                "levelLabel": label,
                "riskCount": len(items),
                "critical": sum(1 for item in items if item["severity"] == "critical"),
                "high": sum(1 for item in items if item["severity"] == "high"),
                "medium": sum(1 for item in items if item["severity"] == "medium"),
                "low": sum(1 for item in items if item["severity"] == "low"),
                "topRisk": items[0]["title"] if items else "",
            }
        )

    total_weight = sum(weights.values()) or 1.0
    weighted = sum(weights[key] * scores[key] for key in CATEGORY_ORDER) / total_weight
    raw_score = int(round(clamp(weighted, 0, 100)))

    critical_count = sum(1 for risk in risks if risk.get("severity") == "critical")
    high_count = sum(1 for risk in risks if risk.get("severity") == "high")
    override = False
    score = raw_score
    # A confirmed critical clause cannot produce a "moderate" overall result.
    if critical_count and score < 61:
        score = 61
        override = True

    level, label = classification_for(score)
    return {
        "overall": {
            "score": score,
            "rawScore": raw_score,
            "level": level,
            "levelLabel": label,
            "criticalOverride": override,
            "criticalCount": critical_count,
            "highCount": high_count,
        },
        "categories": category_rows,
        "scoring": {
            "formula": (
                "riskScore = ruleBaseScore + documented modifiers (percentages, day counts, amounts), clamped 1-100. "
                "categoryScore = 0.65 x worst risk + 0.35 x mean risk. "
                "overallScore = sum(weight_i x categoryScore_i) / sum(weight_i), rounded; "
                "a confirmed critical finding floors the overall score at 61."
            ),
            "weights": weights,
            "thresholds": [
                {"min": threshold, "level": level, "label": label}
                for threshold, level, label in CLASSIFICATION_THRESHOLDS
            ],
            "missingInformationCounted": False,
            "analysisMode": analysis_mode,
        },
    }


def score_llm_finding(severity: str, confidence: float) -> int:
    """Converts an LLM finding into a deterministic score band.

    The model chooses a severity band, never a number; the score is the band's
    floor adjusted by the model's stated confidence (capped at the band ceiling).
    """
    bands = {
        "critical": (80, 100),
        "high": (61, 80),
        "medium": (41, 60),
        "low": (21, 40),
    }
    low, high = bands.get(str(severity).lower(), (41, 60))
    confidence = clamp(float(confidence or 0.5), 0.0, 1.0)
    return int(round(low + (high - low) * confidence * 0.5))
