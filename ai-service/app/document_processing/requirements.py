"""Rule-based requirement extraction.

Only sentences that are literally present in the document are reported. Every
requirement keeps its source page and source text, and classification
uncertainty is surfaced as `needsReview` rather than guessed away.
"""
from __future__ import annotations

import re
from typing import Iterable

from .. import config

CATEGORIES = (
    "Eligibility",
    "Technical",
    "Financial",
    "Legal",
    "Documentation",
    "Delivery",
    "Compliance",
    "General",
)

REQUIREMENT_CATEGORIES = CATEGORIES

# Weighted keyword sets per category (word/phrase matches, case-insensitive).
_CATEGORY_KEYWORDS: dict[str, tuple[tuple[str, int], ...]] = {
    "Eligibility": (
        ("eligib", 3),
        ("pre-qualif", 3),
        ("prequalif", 3),
        ("bidder shall be", 2),
        ("years of experience", 3),
        ("experience in", 2),
        ("minimum turnover", 3),
        ("annual turnover", 3),
        ("registration", 2),
        ("registered with", 2),
        ("licen", 2),
        ("certified", 1),
        ("financial capacity", 2),
        ("similar projects", 2),
    ),
    "Technical": (
        ("technical specification", 3),
        ("specification", 2),
        ("performance", 2),
        ("design", 1),
        ("equipment", 2),
        ("material", 2),
        ("installation", 2),
        ("commissioning", 3),
        ("testing", 2),
        ("iso ", 2),
        ("standard", 1),
        ("capacity", 1),
        ("accuracy", 1),
        ("software", 1),
        ("hardware", 1),
    ),
    "Financial": (
        ("financial", 3),
        ("price", 2),
        ("pricing", 3),
        ("cost", 2),
        ("budget", 2),
        ("currency", 2),
        ("bid security", 3),
        ("tender security", 3),
        ("bank guarantee", 3),
        ("performance bond", 3),
        ("invoice", 2),
        ("tax", 1),
        ("vat", 1),
        ("fee", 1),
    ),
    "Legal": (
        ("legal", 3),
        ("law", 2),
        ("statutory", 2),
        ("regulation", 2),
        ("jurisdiction", 2),
        ("arbitration", 3),
        ("dispute", 2),
        ("indemn", 3),
        ("liabilit", 2),
        ("penalt", 3),
        ("liquidated damages", 3),
        ("confidential", 2),
        ("insurance", 2),
        ("governing law", 3),
    ),
    "Documentation": (
        ("document", 1),
        ("certificate", 3),
        ("form", 1),
        ("annex", 2),
        ("appendix", 2),
        ("submission", 2),
        ("submit", 2),
        ("proposal", 1),
        ("signed", 2),
        ("stamped", 2),
        ("notar", 3),
        ("copies", 1),
        ("duly", 2),
    ),
    "Delivery": (
        ("deliver", 3),
        ("delivery", 3),
        ("completion", 2),
        ("schedule", 2),
        ("milestone", 3),
        ("timeline", 2),
        ("lead time", 3),
        ("mobilis", 3),
        ("mobiliz", 3),
        ("shipment", 3),
        ("within \\d+", 2),
        ("working days", 2),
        ("calendar days", 2),
    ),
    "Compliance": (
        ("comply", 3),
        ("compliance", 3),
        ("conform", 3),
        ("adhere", 2),
        ("audit", 2),
        ("inspection", 2),
        ("health and safety", 3),
        ("hse", 3),
        ("environmental", 2),
        ("quality assurance", 3),
        ("quality control", 2),
    ),
}

_OBLIGATION_STRONG = re.compile(
    r"\b(shall|must|is required to|are required to|will be required to|is mandatory|are mandatory)\b",
    re.IGNORECASE,
)
_OBLIGATION_WEAK = re.compile(
    r"\b(should|may|preferred|desirable|optional|where possible)\b", re.IGNORECASE
)
_PROHIBITION = re.compile(r"\b(shall not|must not|may not|is not permitted|are not permitted|prohibited)\b", re.IGNORECASE)

_SENTENCE_SPLIT = re.compile(r"(?<=[.!?;])\s+(?=[A-Z0-9(\"'])|\n{2,}|\n(?=[\u2022\-\*]\s+)")
_BULLET_PREFIX = re.compile(r"^[\s\u2022\-\*\u2013\u2014\)]+")

_DATE_PATTERNS = (
    re.compile(r"\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b"),
    re.compile(r"\b\d{4}-\d{2}-\d{2}\b"),
    re.compile(
        r"\b(?:january|february|march|april|may|june|july|august|september|october|november|december)"
        r"\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b\d{1,2}(?:st|nd|rd|th)?\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)"
        r",?\s+\d{4}\b",
        re.IGNORECASE,
    ),
)
_DEADLINE_CONTEXT = re.compile(
    r"\b(deadline|closing date|due date|submission date|submit(?:ted)? (?:by|no later than)|"
    r"not later than|no later than|before|by)\b",
    re.IGNORECASE,
)


def _normalise(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def split_sentences(text: str) -> list[str]:
    if not text:
        return []
    parts: list[str] = []
    for block in text.split("\n"):
        for piece in _SENTENCE_SPLIT.split(block):
            cleaned = _normalise(_BULLET_PREFIX.sub("", piece or ""))
            if cleaned:
                parts.append(cleaned)
    return parts


def classify_category(text: str) -> tuple[str, float]:
    lowered = text.lower()
    scores: dict[str, int] = {}
    for category, keywords in _CATEGORY_KEYWORDS.items():
        score = 0
        for phrase, weight in keywords:
            if re.search(rf"\b{phrase}" if not phrase.startswith("within") else phrase, lowered):
                score += weight
        if score:
            scores[category] = score

    if not scores:
        return "General", 0.0

    ranked = sorted(scores.items(), key=lambda item: item[1], reverse=True)
    top_category, top_score = ranked[0]
    second_score = ranked[1][1] if len(ranked) > 1 else 0

    if top_score < 2 or top_score == second_score:
        return "General", 0.0
    confidence = 0.55 + min(0.3, top_score * 0.05) - min(0.15, max(0, second_score - 1) * 0.03)
    return top_category, round(max(0.3, min(0.9, confidence)), 2)


def classify_mandatory(text: str) -> str:
    if _PROHIBITION.search(text):
        return "mandatory"
    if _OBLIGATION_STRONG.search(text):
        return "mandatory"
    if _OBLIGATION_WEAK.search(text):
        return "optional"
    return "unspecified"


def _is_candidate(sentence: str) -> bool:
    if len(sentence) < config.MIN_REQUIREMENT_CHARS:
        return False
    if not re.search(r"[A-Za-z]{3}", sentence):
        return False
    # Skip table-of-contents style lines such as "3.2 Scope of Work .... 14".
    if re.search(r"\.{3,}\s*\d+$", sentence):
        return False
    if len(sentence.split()) < 5:
        return False
    return True


def _build_title(sentence: str) -> str:
    title = re.split(r"[:;]", sentence, maxsplit=1)[0].strip()
    if len(title) > 110:
        title = title[:107].rsplit(" ", 1)[0] + "…"
    return title


def extract_requirements(
    pages: Iterable[dict],
    sections_by_page: dict[int, dict] | None = None,
    max_items: int | None = None,
) -> list[dict]:
    """Extracts obligation sentences with category, modality and source info."""
    limit = max_items or config.MAX_REQUIREMENTS
    sections_by_page = sections_by_page or {}
    results: list[dict] = []
    seen: set[str] = set()

    for page in pages:
        page_number = page.get("pageNumber", 0)
        section = sections_by_page.get(page_number)
        for sentence in split_sentences(page.get("text", "")):
            if len(results) >= limit:
                return results
            if not _is_candidate(sentence):
                continue

            strong = bool(_OBLIGATION_STRONG.search(sentence)) or bool(_PROHIBITION.search(sentence))
            weak = bool(_OBLIGATION_WEAK.search(sentence))
            if not (strong or weak):
                continue

            signature = re.sub(r"[^a-z0-9]+", " ", sentence.lower()).strip()
            if signature in seen:
                continue
            seen.add(signature)

            category, category_confidence = classify_category(sentence)
            mandatory = classify_mandatory(sentence)

            confidence = 0.5
            method = "rule-based-modal"
            if strong:
                confidence += 0.25
            elif weak:
                confidence += 0.1
            if category != "General":
                confidence += 0.1 * category_confidence
            if re.search(r"\d", sentence):
                confidence += 0.03
            if section and section.get("type") not in (None, "", "other"):
                confidence += 0.05
            confidence = round(min(0.95, confidence), 2)
            if not strong and not weak:
                method = "rule-based-keyword"

            needs_review = confidence < 0.62 or category == "General" or mandatory == "unspecified"

            results.append(
                {
                    "title": _build_title(sentence),
                    "description": sentence,
                    "category": category,
                    "mandatory": mandatory,
                    "sourcePage": page_number,
                    "sourceText": sentence,
                    "sectionTitle": (section or {}).get("title", ""),
                    "sectionType": (section or {}).get("type", ""),
                    "confidence": confidence,
                    "method": method,
                    "needsReview": needs_review,
                }
            )

    return results


def extract_deadlines(pages: Iterable[dict], limit: int = 40) -> list[dict]:
    """Returns explicit dates that appear next to a deadline keyword only."""
    found: list[dict] = []
    seen: set[str] = set()

    for page in pages:
        page_number = page.get("pageNumber", 0)
        for sentence in split_sentences(page.get("text", "")):
            if len(found) >= limit:
                return found
            if not _DEADLINE_CONTEXT.search(sentence):
                continue
            for pattern in _DATE_PATTERNS:
                match = pattern.search(sentence)
                if not match:
                    continue
                value = match.group(0)
                signature = f"{value}|{page_number}"
                if signature in seen:
                    break
                seen.add(signature)
                found.append(
                    {
                        "page": page_number,
                        "value": value,
                        "text": sentence[:400],
                        "confidence": 0.8,
                        "method": "rule-based-date",
                    }
                )
                break

    return found
