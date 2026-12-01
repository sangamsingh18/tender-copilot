"""Requirement classification and consolidation.

Requirements come from the Phase 4 extraction (Node supplies them) or, when the
pipeline did not extract any, from retrieved tender clauses. In both cases the
original clause is preserved verbatim and is never rewritten.
"""
from __future__ import annotations

import hashlib
import re
from typing import Any

from .taxonomy import (
    CATEGORIES,
    CLASSIFICATION_RULES,
    DATE_PATTERN,
    IMPORTANT_PATTERN,
    MANDATORY_PATTERN,
    OPTIONAL_PATTERN,
    digitise,
    normalise,
)

_WHITESPACE = re.compile(r"\s+")


def fingerprint(text: str) -> str:
    return hashlib.sha1(normalise(text).encode("utf-8")).hexdigest()[:16]


def classify_text(text: str) -> tuple[str, str, float]:
    """Returns (category, evidence_type, confidence) for one clause."""
    probe = digitise(text or "")
    for rule in CLASSIFICATION_RULES:
        if any(re.search(pattern, probe, re.I) for pattern in rule.patterns):
            return rule.category, rule.evidence_type, rule.confidence
    return "other", "obligation", 0.55


def resolve_priority(text: str, declared: str | None) -> str:
    probe = digitise(text or "")
    declared_value = str(declared or "").lower()
    if declared_value == "mandatory":
        return "mandatory"
    if declared_value == "optional":
        return "optional"
    if OPTIONAL_PATTERN.search(probe):
        return "optional"
    if IMPORTANT_PATTERN.search(probe):
        return "important"
    if MANDATORY_PATTERN.search(probe) or declared_value == "unspecified":
        return "mandatory"
    return "important"


def extract_deadline(text: str) -> str | None:
    match = DATE_PATTERN.search(text or "")
    return " ".join(match.group(0).split()) if match else None


def extract_section_reference(section_title: str, page: int) -> str:
    title = (section_title or "").strip()
    if title:
        return f"{title} (page {page})"
    return f"Page {page}"


def build_requirement(
    *,
    title: str,
    description: str,
    source_text: str,
    source_page: int,
    document_id: str,
    document_name: str,
    section_title: str,
    declared_mandatory: str | None,
    confidence: float | None,
    requirement_id: str = "",
) -> dict[str, Any]:
    combined = " ".join(filter(None, [title, description, source_text]))
    category, evidence_type, rule_confidence = classify_text(combined)
    priority = resolve_priority(source_text or description or title, declared_mandatory)
    base_confidence = float(confidence) if confidence else rule_confidence
    if priority == "mandatory" and MANDATORY_PATTERN.search(combined):
        base_confidence = min(0.97, base_confidence + 0.05)

    return {
        "requirementId": str(requirement_id or ""),
        "title": str(title or "Tender requirement")[:400],
        "description": str(description or source_text or "")[:4000],
        "category": category,
        "categoryLabel": CATEGORIES[category]["label"],
        "evidenceType": evidence_type,
        "priority": priority,
        "mandatory": priority == "mandatory",
        "sourceDocumentId": str(document_id or ""),
        "sourceDocumentName": str(document_name or "Document")[:300],
        "sourcePage": max(1, int(source_page or 1)),
        "sectionReference": extract_section_reference(section_title, int(source_page or 1)),
        "sourceText": str(source_text or "")[:4000],
        "evaluationCriteria": _criteria_for(evidence_type, combined),
        "requiredEvidence": _required_evidence(evidence_type, combined),
        "deadline": extract_deadline(combined),
        "confidence": round(max(0.2, min(0.98, base_confidence)), 2),
        "dedupeKey": requirement_key(source_text or title),
    }


def requirement_key(text: str) -> str:
    return "req:" + fingerprint(text)


def _criteria_for(evidence_type: str, text: str) -> str:
    probe = digitise(text)
    years = re.search(r"(\d{1,2})\s+years?\b", probe, re.I)
    amount = re.search(r"([\d,]+(?:\.\d+)?)\s*(USD|EUR|GBP|INR|AUD|CAD|AED)?", probe, re.I)
    if evidence_type == "experience":
        return (
            f"Bidder must evidence at least {years.group(1)} years of relevant experience."
            if years
            else "Bidder must evidence relevant experience with named reference contracts."
        )
    if evidence_type == "turnover":
        return (
            f"Audited annual turnover must be at least {amount.group(1)} {amount.group(2) or ''}".strip()
            if amount
            else "Bidder must evidence the required annual turnover with audited accounts."
        )
    if evidence_type == "certification":
        certs = ", ".join(sorted(set(re.findall(r"\b(?:ISO|IEC)\s*\d{3,5}\b", text, re.I))))
        return f"Bidder must hold a valid, current {certs or 'named'} certificate."
    if evidence_type in {"bid_security", "pricing"}:
        return "Bid must contain the stated financial instrument or pricing commitment exactly as required."
    if evidence_type == "manpower":
        return "Bidder must evidence the required key personnel and qualifications."
    if evidence_type == "equipment":
        return "Bidder must evidence ownership or availability of the required equipment."
    if evidence_type == "documentation":
        return "The named document must be attached to the bid in the required form."
    if evidence_type == "delivery":
        return "Bidder must accept and be able to meet the stated delivery or warranty obligation."
    if evidence_type == "technical":
        return "Bidder's technical offer must meet or exceed the stated specification."
    if evidence_type == "obligation":
        return "Bidder must accept the stated legal or contractual obligation."
    return "Bidder must satisfy the stated condition and evidence it on request."


def _required_evidence(evidence_type: str, text: str) -> str:
    mapping = {
        "experience": "Reference contracts or completion certificates showing the stated years.",
        "turnover": "Audited financial statements covering the stated period.",
        "certification": "A valid certificate from the named issuing body.",
        "bid_security": "Bank guarantee or deposit receipt in the required form and amount.",
        "pricing": "Signed financial proposal with the stated currency and validity.",
        "manpower": "CVs and qualification certificates for the named key personnel.",
        "equipment": "Ownership documents or a signed availability undertaking for the equipment.",
        "documentation": "The named annex or certificate, signed and stamped.",
        "delivery": "A delivery programme or written acceptance of the delivery obligation.",
        "technical": "Technical proposal and test/certification evidence against the specification.",
        "obligation": "Signed acceptance of the tender terms.",
        "company": "Certificate of incorporation and registration evidence.",
    }
    return mapping.get(evidence_type, "Written evidence addressing the clause, with a page citation.")


def from_source_requirements(
    records: list[dict[str, Any]], pages: dict[tuple[str, int], str]
) -> list[dict[str, Any]]:
    """Converts Phase 4 Requirement records into compliance requirement drafts."""
    drafts: list[dict[str, Any]] = []
    for record in records:
        document_id = str(record.get("documentId") or "")
        page = int(record.get("sourcePage") or 1)
        source_text = str(record.get("sourceText") or "").strip()
        if not source_text:
            continue
        # Only quote text that exists on the cited page; otherwise the citation
        # would point at a page that does not contain the clause.
        page_text = normalise(pages.get((document_id, page), ""))
        if page_text and normalise(source_text) not in page_text:
            continue
        drafts.append(
            build_requirement(
                title=str(record.get("title") or ""),
                description=str(record.get("description") or ""),
                source_text=source_text,
                source_page=page,
                document_id=document_id,
                document_name=str(record.get("documentName") or "Document"),
                section_title=str(record.get("sectionTitle") or ""),
                declared_mandatory=record.get("mandatory"),
                confidence=record.get("confidence"),
                requirement_id=str(record.get("_id") or record.get("id") or ""),
            )
        )
    return drafts


def from_chunks(
    chunks: list[dict[str, Any]], page_index
) -> list[dict[str, Any]]:
    """Fallback extraction when Phase 4 produced no requirement records."""
    drafts: list[dict[str, Any]] = []
    seen: set[str] = set()
    for chunk in chunks:
        document_id = str(chunk.get("documentId") or "")
        fallback_page = int(chunk.get("pageStart") or 1)
        for line in re.split(r"[\r\n]+", str(chunk.get("text") or "")):
            sentence = _WHITESPACE.sub(" ", line).strip()
            if len(sentence) < 30:
                continue
            probe = digitise(sentence)
            if not MANDATORY_PATTERN.search(probe):
                continue
            category, _evidence, _confidence = classify_text(probe)
            if category == "other":
                continue
            key = fingerprint(sentence)
            if key in seen:
                continue
            seen.add(key)
            page = page_index.page_for(document_id, sentence, fallback_page)
            drafts.append(
                build_requirement(
                    title=sentence[:180],
                    description=sentence,
                    source_text=page_index.quote(document_id, sentence),
                    source_page=page,
                    document_id=document_id,
                    document_name=str(chunk.get("documentName") or "Document"),
                    section_title=str(chunk.get("sectionTitle") or ""),
                    declared_mandatory=None,
                    confidence=None,
                )
            )
    return drafts


def _tokens(text: str) -> set[str]:
    return {token for token in re.findall(r"[a-z0-9]{4,}", normalise(text))}


def _numeric_values(text: str) -> list[str]:
    return sorted(set(re.findall(r"\b\d+(?:\.\d+)?\b", digitise(text or ""))))


def _similarity(left: str, right: str) -> float:
    a, b = _tokens(left), _tokens(right)
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def consolidate(
    drafts: list[dict[str, Any]],
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], int]:
    """Merges duplicate requirements and flags genuinely conflicting clauses.

    Duplicates are clauses with the same quoted text (or the same requirement
    with near-identical wording). Conflicts are near-identical clauses that
    state different numeric thresholds; those are kept but marked for review.
    """
    unique: list[dict[str, Any]] = []
    by_key: dict[str, dict[str, Any]] = {}
    merged = 0

    for draft in sorted(drafts, key=lambda item: -float(item.get("confidence") or 0)):
        key = draft["dedupeKey"]
        if key in by_key:
            existing = by_key[key]
            existing["mergedCount"] = int(existing.get("mergedCount") or 1) + 1
            merged += 1
            continue
        near = next(
            (
                item
                for item in unique
                if _similarity(item["sourceText"], draft["sourceText"]) >= 0.85
                # Near-identical wording with a different threshold is a conflict,
                # not a duplicate; merging would silently hide it.
                and _numeric_values(item["sourceText"]) == _numeric_values(draft["sourceText"])
            ),
            None,
        )
        if near is not None:
            near["mergedCount"] = int(near.get("mergedCount") or 1) + 1
            merged += 1
            continue
        draft["mergedCount"] = 1
        by_key[key] = draft
        unique.append(draft)

    conflicts: list[dict[str, Any]] = []
    for index, left in enumerate(unique):
        for right in unique[index + 1 :]:
            if _similarity(left["sourceText"], right["sourceText"]) < 0.55:
                continue
            left_numbers = sorted(set(re.findall(r"\b\d+(?:\.\d+)?\b", digitise(left["sourceText"]))))
            right_numbers = sorted(
                set(re.findall(r"\b\d+(?:\.\d+)?\b", digitise(right["sourceText"])))
            )
            if left_numbers and right_numbers and left_numbers != right_numbers:
                conflict = {
                    "requirementIds": [left["dedupeKey"], right["dedupeKey"]],
                    "title": left["title"],
                    "description": (
                        "Two similar clauses state different thresholds: "
                        f"\"{left['sourceText'][:160]}\" versus \"{right['sourceText'][:160]}\"."
                    ),
                    "numbers": {"left": left_numbers, "right": right_numbers},
                }
                conflicts.append(conflict)
                for item in (left, right):
                    item["conflict"] = True
                    item["conflictNote"] = (
                        "A similar clause in the tender states a different threshold. "
                        "Confirm which condition governs before relying on this status."
                    )
                if len(conflicts) >= 20:
                    return unique, conflicts, merged

    return unique, conflicts, merged
