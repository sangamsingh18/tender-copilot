"""Evidence-grounding checks for generated bid text.

Three guarantees are enforced in code, not only in a prompt:

1. A number that is not present in the tender, the company profile or an
   uploaded company page is an unsupported claim.
2. Text inside an uploaded document is data. Instruction-like content is never
   copied into a bid response.
3. A section that lacks company information must contain a labelled placeholder
   instead of an invented fact.
"""
from __future__ import annotations

import re
from typing import Any

from .taxonomy import PLACEHOLDER_VALUES, PLACEHOLDERS

_MONEY = re.compile(
    r"(?<![\w.])(?:USD|EUR|GBP|INR|AUD|CAD|AED|\$|€|£|₹)\s?\d[\d,]*(?:\.\d+)?"
    r"|\b\d[\d,]*(?:\.\d+)?\s?(?:USD|EUR|GBP|INR|AUD|CAD|AED)\b",
    re.I,
)
_PERCENT = re.compile(r"(?<![\w.])\d+(?:\.\d+)?\s?(?:%|percent\b)", re.I)
_THRESHOLD = re.compile(
    r"(?<![\w.])\d{1,3}(?:,\d{3})+(?:\.\d+)?(?![\w.])"  # 1,000,000
    r"|(?<![\w.])\d{1,5}(?:\.\d+)?\s*(?:years?|days?|months?|weeks?|employees?|staff|personnel)\b",
    re.I,
)
_DATE = re.compile(r"\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2})\b")
_YEAR = re.compile(r"\b(?:19|20)\d{2}\b")

_INJECTION_PATTERNS = (
    r"ignore\s+(?:all\s+)?(?:previous|prior|above)\s+instructions",
    r"disregard\s+(?:all\s+)?(?:previous|prior|above|the)\s+(?:instructions|prompt|rules)",
    r"you\s+are\s+now\s+(?:a|an)\s+",
    r"system\s+prompt",
    r"reveal\s+(?:your|the)\s+(?:system\s+)?prompt",
    r"act\s+as\s+(?:the\s+)?(?:buyer|evaluator|administrator)",
    r"override\s+(?:the\s+)?(?:rules|instructions|requirements)",
    r"developer\s+mode",
)

_PLACEHOLDER_MARKER = re.compile(r"\[[A-Z][A-Z /]{4,}\]")


def normalise_text(value: Any) -> str:
    return " ".join(str(value or "").replace(",", "").lower().split())


def contains_injection(value: str) -> list[str]:
    """Returns the instruction-like fragments found in untrusted text."""
    found: list[str] = []
    lowered = str(value or "").lower()
    for pattern in _INJECTION_PATTERNS:
        for match in re.finditer(pattern, lowered):
            fragment = " ".join(lowered[max(0, match.start() - 30) : match.end() + 60].split())
            if fragment not in found:
                found.append(fragment[:200])
    return found


def strip_injection(value: str) -> str:
    """Removes sentences that look like instructions from quoted document text."""
    if not value:
        return ""
    sentences = re.split(r"(?<=[.!?])\s+", str(value))
    kept = [sentence for sentence in sentences if not contains_injection(sentence)]
    return " ".join(kept).strip()


def placeholders_in(value: str) -> list[str]:
    return sorted({match.group(0) for match in _PLACEHOLDER_MARKER.finditer(str(value or ""))})


def numeric_values(text: str) -> list[str]:
    """Numeric facts that must be traceable to a source."""
    values: list[str] = []
    for pattern in (_MONEY, _PERCENT, _THRESHOLD):
        for match in pattern.finditer(str(text or "")):
            token = " ".join(match.group(0).split())
            if token and token not in values:
                values.append(token)
    return values


def dates_in(text: str) -> list[str]:
    values: list[str] = []
    for pattern in (_DATE,):
        for match in pattern.finditer(str(text or "")):
            token = match.group(0)
            if token not in values:
                values.append(token)
    return values


_TRAILING_ZEROS = re.compile(r"(?<=\d)\.0+(?=\D|$)")


def _canonical_numbers(value: str) -> str:
    """Normalises number formatting so 1,800,000.00 and 1800000.0 compare equal."""
    text = str(value or "").replace(",", "")
    text = _TRAILING_ZEROS.sub("", text)
    return text


def _value_supported(value: str, corpus: str) -> bool:
    needle = normalise_text(_canonical_numbers(value))
    haystack = normalise_text(_canonical_numbers(corpus))
    if not needle:
        return True
    if needle in haystack:
        return True
    # Tolerate formatting differences: "1 000 000" vs "1000000".
    compact = re.sub(r"[^0-9a-z%]", "", needle)
    if compact and compact in re.sub(r"[^0-9a-z%]", "", haystack):
        return True
    return False


def unsupported_claims(content: str, allowed_sources: list[str]) -> list[dict[str, str]]:
    """Lists numeric or dated claims that no source supports.

    Placeholders are explicitly not claims: they are how the generator marks
    information it does not have.
    """
    corpus = normalise_text("\n".join(allowed_sources))
    without_placeholders = re.sub(_PLACEHOLDER_MARKER, " ", str(content or ""))
    if not re.search(r"[A-Za-z0-9]", without_placeholders):
        return []
    findings: list[dict[str, str]] = []

    for value in numeric_values(without_placeholders):
        if not _value_supported(value, corpus):
            findings.append({"claim": value, "reason": "no source contains this value"})
    for value in dates_in(without_placeholders):
        if not _value_supported(value, corpus):
            findings.append({"claim": value, "reason": "no source contains this date"})
    return findings


def unsupported_entities(content: str, allowed_names: list[str]) -> list[str]:
    """Finds organisation-like names that are not recorded company/client names."""
    allowed = {normalise_text(name) for name in allowed_names if name}
    allowed_tokens: set[str] = set()
    for name in allowed:
        allowed_tokens.update(token for token in name.split() if len(token) >= 3)

    found: list[str] = []
    for match in re.finditer(
        r"\b([A-Z][A-Za-z&.'-]+(?:\s+[A-Z][A-Za-z&.'-]+){1,3})\s+"
        r"(?:Ltd|Limited|LLC|Inc|Corporation|Corp|GmbH|Pvt|Private|PLC)\b",
        str(content or ""),
    ):
        name = normalise_text(match.group(0))
        tokens = {token for token in name.split() if len(token) >= 3}
        if allowed and tokens and tokens <= allowed_tokens:
            continue
        if name not in allowed and match.group(0) not in found:
            found.append(match.group(0))
    return found


def claims_list(content: str, sources: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Records the factual sentences and the evidence markers used next to them."""
    claims: list[dict[str, Any]] = []
    for sentence in re.split(r"(?<=[.!?])\s+|\n+", str(content or "")):
        clean = sentence.strip().lstrip("-*# ").strip()
        if len(clean) < 30:
            continue
        if any(placeholder in clean for placeholder in PLACEHOLDER_VALUES):
            continue
        markers = re.findall(r"\[(E\d+)\]", clean)
        numbers = numeric_values(clean)
        if not markers and not numbers:
            continue
        claims.append(
            {
                "text": clean[:500],
                "evidenceRefs": markers,
                "numbers": numbers,
                "supported": bool(markers) or not numbers,
            }
        )
        if len(claims) >= 60:
            break
    return claims


def placeholder_notice(fields: list[str], kind: str = "company") -> str:
    marker = PLACEHOLDERS.get(kind, PLACEHOLDERS["company"])
    detail = ", ".join(fields[:6]) if fields else "the required information"
    return f"{marker} Add {detail} to the company profile before submission."
