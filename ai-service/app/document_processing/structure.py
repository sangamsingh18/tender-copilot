"""Rule-based document structure detection.

Sections are only reported when a heading actually exists in the document.
Nothing is inferred from body text alone, so a missing section stays missing.
"""
from __future__ import annotations

import re
from typing import Iterable

from .. import config

# Canonical section keys used by the API and UI.
SECTION_TYPES = (
    "executive_summary",
    "scope_of_work",
    "eligibility_criteria",
    "technical_specifications",
    "financial_requirements",
    "submission_requirements",
    "important_deadlines",
    "terms_and_conditions",
    "penalty_clauses",
    "payment_terms",
    "warranty_requirements",
    "evaluation_criteria",
    "annexes",
    "other",
)

# Longer phrases are more specific, so they are checked before generic ones.
_SECTION_RULES = (
    ("executive_summary", ("executive summary", "summary of the project", "project overview")),
    ("scope_of_work", ("scope of work", "statement of work", "scope of services", "scope of supply", "scope")),
    ("eligibility_criteria", ("eligibility", "pre-qualification", "prequalification", "qualification criteria", "qualification requirements", "qualifications")),
    ("technical_specifications", ("technical specification", "technical specifications", "technical requirements", "specifications", "specification")),
    ("financial_requirements", ("financial requirement", "financial requirements", "financial capacity", "bid security", "tender security", "price schedule", "pricing", "cost breakdown")),
    ("submission_requirements", ("submission requirement", "submission requirements", "instructions to bidders", "instruction to bidders", "how to submit", "submission of tenders", "submission of bids")),
    ("important_deadlines", ("important deadline", "important deadlines", "key dates", "closing date", "closing dates", "timeline", "schedule of events", "tender schedule")),
    ("terms_and_conditions", ("terms and conditions", "general conditions", "contract conditions", "conditions of contract", "special conditions")),
    ("penalty_clauses", ("penalty", "penalties", "liquidated damages", "delay damages")),
    ("payment_terms", ("payment term", "payment terms", "payment schedule", "invoicing")),
    ("warranty_requirements", ("warranty", "warranties", "guarantee", "defect liability", "maintenance period")),
    ("evaluation_criteria", ("evaluation criteria", "evaluation", "assessment criteria", "scoring", "award criteria")),
    ("annexes", ("annex", "annexes", "appendix", "appendices", "attachment", "attachments")),
)

_NUMBERED_HEADING = re.compile(r"^\s*(\d{1,2}(?:\.\d{1,2}){0,3})[.)]?\s+(\S.{0,180})$")
_ALLCAPS_HEADING = re.compile(r"^[A-Z0-9 &'’/(),.\-:]{4,120}$")


def canonical_type(title: str) -> tuple[str, float]:
    """Maps a heading title to a canonical section key with a confidence score."""
    text = re.sub(r"\s+", " ", (title or "")).strip().lower()
    text = re.sub(r"^[\d.\s)]+", "", text)
    if not text:
        return "other", 0.0

    best = ("other", 0.0)
    for section_type, phrases in _SECTION_RULES:
        for phrase in phrases:
            if not phrase:
                continue
            if text == phrase:
                score = 0.95
            elif text.startswith(phrase):
                score = 0.88
            elif re.search(rf"\b{re.escape(phrase)}\b", text):
                score = 0.8
            else:
                continue
            if score > best[1]:
                best = (section_type, score)
    return best


def is_heading_candidate(title: str) -> bool:
    clean = (title or "").strip()
    if not clean or len(clean) > config.MAX_SECTION_TITLE_CHARS:
        return False
    if clean.endswith((".", ",", ";")) and not _NUMBERED_HEADING.match(clean):
        return False
    if len(clean.split()) > 16:
        return False
    return bool(
        _NUMBERED_HEADING.match(clean)
        or _ALLCAPS_HEADING.match(clean)
        or canonical_type(clean)[1] >= 0.8
        or clean.istitle()
    )


def _heading_key(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", (title or "").lower()).strip()


def filter_running_headers(candidates: list[dict], page_count: int) -> list[dict]:
    """Drops headings that repeat on most pages (running headers/page titles)."""
    if page_count < 4:
        return candidates
    counts: dict[str, int] = {}
    for candidate in candidates:
        counts[_heading_key(candidate["title"])] = counts.get(_heading_key(candidate["title"]), 0) + 1
    threshold = max(3, int(page_count * 0.4))
    return [
        candidate
        for candidate in candidates
        if counts.get(_heading_key(candidate["title"]), 0) < threshold
    ]


def build_sections(
    candidates: Iterable[dict],
    pages: list[dict],
    page_count: int,
) -> list[dict]:
    """Builds ordered sections from heading candidates and page text."""
    filtered = filter_running_headers([c for c in candidates if c.get("title")], page_count)
    if not filtered:
        return []

    # Keep the first occurrence of each title per page ordering.
    seen: set[tuple[str, int]] = set()
    ordered = sorted(filtered, key=lambda item: (item["pageNumber"], item.get("order", 0)))
    unique: list[dict] = []
    for candidate in ordered:
        key = (_heading_key(candidate["title"]), candidate["pageNumber"])
        if key in seen:
            continue
        seen.add(key)
        unique.append(candidate)

    pages_by_number = {page["pageNumber"]: page for page in pages}
    sections: list[dict] = []

    for index, candidate in enumerate(unique):
        title = re.sub(r"\s+", " ", candidate["title"]).strip()
        start_page = candidate["pageNumber"]
        next_page = unique[index + 1]["pageNumber"] if index + 1 < len(unique) else page_count
        end_page = max(start_page, next_page)

        section_type, type_confidence = canonical_type(title)
        char_count = 0
        for page_number in range(start_page, end_page + 1):
            page = pages_by_number.get(page_number)
            if page:
                char_count += page.get("charCount", 0)

        confidence = round(
            min(0.98, 0.5 * float(candidate.get("confidence", 0.6)) + 0.5 * max(type_confidence, 0.4)),
            2,
        )
        sections.append(
            {
                "key": f"{section_type}-{start_page}-{index}",
                "title": title,
                "type": section_type,
                "startPage": start_page,
                "endPage": end_page,
                "charCount": char_count,
                "confidence": confidence,
                "method": candidate.get("method", "rule-based-heading"),
            }
        )

    return sections
