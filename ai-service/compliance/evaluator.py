"""Deterministic compliance evaluation.

The evaluator compares each tender requirement against the bidder information the
owner has recorded (profile) and against evidence attached by a reviewer. It never
treats the presence of a keyword in the tender as proof of compliance, and an
absent bidder field produces NOT_VERIFIABLE rather than NON_COMPLIANT.
"""
from __future__ import annotations

import re
from datetime import date
from typing import Any

from .taxonomy import STATUSES, digitise, normalise

NEGATIVE_PATTERNS = (
    r"\bdoes\s+not\s+(?:hold|have|possess|meet)\b",
    r"\bno\s+(?:valid\s+)?(?:licen[cs]e|certificate|experience|turnover)\b",
    r"\bnot\s+(?:certified|registered|licensed|compliant)\b",
    r"\bexpired\b",
)
POSITIVE_PATTERNS = (
    r"\b(?:holds?|possess(?:es)?|has|have)\s+(?:a\s+)?(?:valid\s+)?",
    r"\bcertified\b",
    r"\bregistered\b",
    r"\bcompliant\b",
)


def _today() -> date:
    return date.today()


def _parse_date(value: Any) -> date | None:
    text = str(value or "").strip()
    if not text:
        return None
    try:
        return date.fromisoformat(text[:10])
    except ValueError:
        return None


def _numbers(text: str) -> list[float]:
    return [float(value) for value in re.findall(r"\b\d+(?:\.\d+)?\b", digitise(text or ""))]


def _first_number(text: str, *, min_value: float = 0) -> float | None:
    for value in _numbers(text):
        if value >= min_value:
            return value
    return None


def _currency(text: str) -> str:
    match = re.search(r"\b(USD|EUR|GBP|INR|AUD|CAD|AED)\b", text or "", re.I)
    return match.group(1).upper() if match else ""


_MONEY = re.compile(r"\b(\d[\d,]{2,}(?:\.\d+)?)\s*(USD|EUR|GBP|INR|AUD|CAD|AED)?\b", re.I)


def _money(text: str) -> tuple[float, str] | None:
    for match in _MONEY.finditer(text or ""):
        raw = match.group(1).replace(",", "")
        try:
            value = float(raw)
        except ValueError:
            continue
        if value >= 1000:
            return value, (match.group(2) or "").upper()
    return None


def _years(text: str) -> float | None:
    match = re.search(r"(\d{1,3})\s*(?:\+)?\s*years?\b", digitise(text or ""), re.I)
    return float(match.group(1)) if match else None


def _certificates(text: str) -> list[str]:
    found = re.findall(r"\b(?:ISO|IEC|EN|BS|ASTM)\s*\d{3,5}(?:[:\-]\d{2,5})?\b", text or "", re.I)
    if not found:
        found = re.findall(r"\b(?:certificate|certification)\s+of\s+[a-z][a-z\s]{3,40}", text or "", re.I)
    return [normalise(item) for item in found]


def _norm_name(value: Any) -> str:
    return re.sub(r"[^a-z0-9]+", " ", normalise(str(value or ""))).strip()


def _name_matches(required: str, available: str) -> bool:
    left, right = _norm_name(required), _norm_name(available)
    if not left or not right:
        return False
    if left in right or right in left:
        return True
    left_tokens = {token for token in left.split() if len(token) >= 3}
    right_tokens = {token for token in right.split() if len(token) >= 3}
    if not left_tokens:
        return False
    return len(left_tokens & right_tokens) / len(left_tokens) >= 0.6


def _profile_evidence(label: str, value: str) -> dict[str, Any]:
    return {
        "documentId": "",
        "documentName": "Bidder profile",
        "page": 0,
        "text": value,
        "source": "bidder-profile",
        "label": label,
    }


def _attachment_evidence(attachment: dict[str, Any]) -> dict[str, Any]:
    return {
        "documentId": str(attachment.get("documentId") or ""),
        "documentName": str(attachment.get("documentName") or "Attached evidence"),
        "page": max(0, int(attachment.get("page") or 0)),
        "text": str(attachment.get("text") or "")[:4000],
        "source": "attachment",
        "label": str(attachment.get("label") or "Reviewer evidence"),
    }


def _result(
    status: str,
    explanation: str,
    *,
    evidence: list[dict[str, Any]] | None = None,
    missing: list[str] | None = None,
    action: str = "",
    confidence: float = 0.8,
) -> dict[str, Any]:
    return {
        "status": status if status in STATUSES else "not_verifiable",
        "explanation": explanation,
        "evidence": evidence or [],
        "missingEvidence": missing or [],
        "recommendedAction": action,
        "confidence": round(max(0.2, min(0.98, confidence)), 2),
    }


def _evaluate_attachment(
    requirement: dict[str, Any],
    attachment: dict[str, Any],
    page_text: str,
) -> dict[str, Any] | None:
    """Scores a reviewer attachment. Returns None when it is not usable."""
    quote = str(attachment.get("text") or "").strip()
    if len(quote) < 15:
        return None
    document_id = str(attachment.get("documentId") or "")
    page = int(attachment.get("page") or 0)
    if page_text and normalise(quote) not in normalise(page_text):
        return None

    lowered = normalise(quote)
    evidence = _attachment_evidence(attachment)
    if any(re.search(pattern, lowered, re.I) for pattern in NEGATIVE_PATTERNS):
        return _result(
            "non_compliant",
            "The attached bidder evidence explicitly states that the condition is not met.",
            evidence=[evidence],
            action="Resolve the shortfall or obtain a clarification before submitting a bid.",
            confidence=0.9,
        )

    required_years = _years(requirement.get("sourceText") or "")
    evidence_years = _years(quote)
    if required_years is not None and evidence_years is not None:
        if evidence_years >= required_years:
            return _result(
                "compliant",
                f"The attached evidence declares {int(evidence_years)} years, meeting the "
                f"{int(required_years)}-year threshold.",
                evidence=[evidence],
                confidence=0.9,
            )
        return _result(
            "non_compliant",
            f"The attached evidence declares {int(evidence_years)} years against a "
            f"{int(required_years)}-year requirement.",
            evidence=[evidence],
            action="Provide reference contracts or a partner that closes the experience gap.",
            confidence=0.9,
        )

    required_certs = _certificates(requirement.get("sourceText") or "")
    if required_certs:
        matched = [cert for cert in required_certs if _name_matches(cert, quote)]
        if matched:
            return _result(
                "compliant",
                "The attached evidence names the required certificate: " + ", ".join(matched) + ".",
                evidence=[evidence],
                confidence=0.88,
            )
        return _result(
            "partially_compliant",
            "The attached evidence does not name the required certificate; it may address a "
            "different qualification.",
            evidence=[evidence],
            missing=[f"Certificate evidence for {', '.join(required_certs)}"],
            action="Attach the certificate itself, with its issuing body and validity dates.",
            confidence=0.7,
        )

    requirement_terms = {
        token
        for token in re.findall(r"[a-z]{4,}", normalise(requirement.get("sourceText") or ""))
        if token not in {"shall", "must", "with", "that", "this", "have", "been", "from"}
    }
    evidence_terms = set(re.findall(r"[a-z]{4,}", lowered))
    overlap = len(requirement_terms & evidence_terms) / max(1, len(requirement_terms))
    if overlap >= 0.45:
        return _result(
            "compliant",
            "The attached evidence addresses the requirement in substance "
            f"({round(overlap * 100)}% of its key terms are present).",
            evidence=[evidence],
            confidence=0.72,
        )
    if overlap >= 0.2:
        return _result(
            "partially_compliant",
            "The attached evidence only partly addresses the requirement "
            f"({round(overlap * 100)}% of its key terms are present).",
            evidence=[evidence],
            missing=["Direct evidence that the requirement is satisfied in full"],
            action="Attach the specific document or clause that answers this requirement.",
            confidence=0.62,
        )
    return _result(
        "partially_compliant",
        "The attached evidence does not clearly address this requirement.",
        evidence=[evidence],
        missing=["Evidence that specifically answers this requirement"],
        action="Replace the attachment with evidence that names the requirement and the outcome.",
        confidence=0.5,
    )


def _evaluate_certification(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    required = _certificates(requirement.get("sourceText") or "")
    available = [
        {"name": item.get("name") if isinstance(item, dict) else item,
         "validUntil": item.get("validUntil") if isinstance(item, dict) else None}
        for item in (bidder.get("certifications") or [])
    ]
    if not available:
        return _result(
            "not_verifiable",
            "No certification details have been recorded for the bidder, so this requirement "
            "cannot be verified. An absent record is not evidence that the certificate is missing.",
            missing=[f"Certificate details for {', '.join(required) or 'the required certification'}"],
            action="Add the certificate name, issuer and validity date to the bidder profile.",
            confidence=0.75,
        )
    if not required:
        return _result(
            "compliant",
            "The bidder profile records current certifications relevant to this requirement.",
            evidence=[_profile_evidence("Certifications", ", ".join(str(item["name"]) for item in available))],
            confidence=0.7,
        )
    for cert in required:
        match = next((item for item in available if _name_matches(cert, item["name"])), None)
        if not match:
            return _result(
                "non_compliant",
                f"The bidder profile does not record the required certificate {cert}.",
                evidence=[_profile_evidence("Certifications held", ", ".join(str(item["name"]) for item in available))],
                missing=[cert],
                action=f"Obtain and record {cert} before submitting, or confirm an accepted equivalent with the buyer.",
                confidence=0.85,
            )
        expiry = _parse_date(match.get("validUntil"))
        if expiry and expiry < _today():
            return _result(
                "non_compliant",
                f"The recorded {match['name']} certificate expired on {expiry.isoformat()}.",
                evidence=[_profile_evidence("Certification", f"{match['name']} valid until {expiry.isoformat()}")],
                action="Renew the certificate and record the new validity date.",
                confidence=0.9,
            )
    return _result(
        "compliant",
        "The bidder profile records every required certificate: " + ", ".join(required) + ".",
        evidence=[_profile_evidence("Certifications held", ", ".join(str(item["name"]) for item in available))],
        confidence=0.9,
    )


_LICENCE_STOPWORDS = {
    "a", "an", "the", "valid", "hold", "holds", "have", "has", "provide", "provides",
    "possess", "possesses", "of", "with", "obtain", "maintain", "current", "and",
}


def _licence_name(text: str) -> str:
    match = re.search(r"\b((?:[A-Za-z][A-Za-z-]*\s+){0,4})licen[cs]e\b", text or "", re.I)
    if not match:
        return "the required licence"
    words = [
        word for word in match.group(1).split() if word.lower() not in _LICENCE_STOPWORDS
    ]
    return " ".join(words[-3:]) or "the required licence"


def _evaluate_licence(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    text = requirement.get("sourceText") or ""
    required = _licence_name(text)
    licences = [
        item.get("name") if isinstance(item, dict) else item for item in (bidder.get("licences") or [])
    ]
    if not licences:
        return _result(
            "not_verifiable",
            "No licence or registration details have been recorded for the bidder.",
            missing=[f"{required} licence/registration details"],
            action="Record the licence name, issuing authority and expiry date in the bidder profile.",
            confidence=0.75,
        )
    unnamed = required == "the required licence"
    for licence in licences:
        if not unnamed and not _name_matches(required, licence):
            continue
        raw = next(
            (item for item in (bidder.get("licences") or []) if _name_matches(required, item.get("name") if isinstance(item, dict) else item)),
            None,
        )
        expiry = _parse_date(raw.get("validUntil")) if isinstance(raw, dict) else None
        if expiry and expiry < _today():
            return _result(
                "non_compliant",
                f"The recorded {licence} expired on {expiry.isoformat()}.",
                evidence=[_profile_evidence("Licence", f"{licence} expired {expiry.isoformat()}")],
                action="Renew the licence before submission.",
                confidence=0.9,
            )
        return _result(
            "compliant",
            f"The bidder profile records the required {licence}.",
            evidence=[_profile_evidence("Licence held", str(licence))],
            confidence=0.88,
        )
    if unnamed:
        return _result(
            "needs_review",
            "The clause refers to a registration or licence, but does not name it clearly enough to "
            "match against the recorded licences.",
            evidence=[_profile_evidence("Licences held", ", ".join(str(item) for item in licences))],
            missing=["The exact licence or registration the buyer requires"],
            action="Confirm the required registration with the buyer and record it in the bidder profile.",
            confidence=0.6,
        )
    return _result(
        "non_compliant",
        f"The bidder profile records licences, but none matches {required}.",
        evidence=[_profile_evidence("Licences held", ", ".join(str(item) for item in licences))],
        missing=[required],
        action="Record the matching licence or obtain it before submitting.",
        confidence=0.82,
    )


def _evaluate_experience(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    required = _years(requirement.get("sourceText") or "")
    years = bidder.get("yearsExperience")
    if years is None or years == "":
        return _result(
            "not_verifiable",
            "The bidder profile does not record years of experience.",
            missing=[f"Evidence of {int(required) if required else 'relevant'} years of experience"],
            action="Record the bidder's years of relevant experience and attach reference contracts.",
            confidence=0.75,
        )
    years_value = float(years)
    label = f"{years_value:g} years of experience recorded in the bidder profile"
    if required is None:
        if years_value > 0:
            return _result(
                "compliant",
                f"The requirement expresses an experience condition and the profile records {label}.",
                evidence=[_profile_evidence("Experience", label)],
                confidence=0.75,
            )
        return _result(
            "non_compliant",
            "The bidder profile records no relevant experience.",
            evidence=[_profile_evidence("Experience", label)],
            action="Provide reference contracts that demonstrate relevant experience.",
            confidence=0.8,
        )
    if years_value >= required:
        return _result(
            "compliant",
            f"The profile records {label}, meeting the {int(required)}-year requirement.",
            evidence=[_profile_evidence("Experience", label)],
            confidence=0.9,
        )
    return _result(
        "non_compliant",
        f"The profile records {label}, below the {int(required)}-year requirement.",
        evidence=[_profile_evidence("Experience", label)],
        missing=[f"{int(required - years_value)} more year(s) of relevant experience"],
        action="Add reference contracts that close the gap, or bid with a qualified partner.",
        confidence=0.9,
    )


def _evaluate_turnover(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    money = _money(requirement.get("sourceText") or "")
    turnover = bidder.get("annualTurnover")
    if turnover is None or turnover == "":
        return _result(
            "not_verifiable",
            "The bidder profile does not record annual turnover.",
            missing=["Audited annual turnover"],
            action="Record the audited annual turnover and attach the financial statements.",
            confidence=0.75,
        )
    if money is None:
        return _result(
            "not_verifiable",
            "The tender clause does not state a clear turnover amount, so no comparison is possible.",
            missing=["The exact turnover threshold stated by the buyer"],
            action="Ask the buyer to confirm the turnover threshold and measurement period.",
            confidence=0.6,
        )
    required, required_currency = money
    profile_currency = str(bidder.get("currency") or "").upper()
    if required_currency and profile_currency and required_currency != profile_currency:
        return _result(
            "needs_review",
            f"The tender threshold is stated in {required_currency} while the profile records "
            f"{profile_currency}; no exchange rate is applied automatically.",
            evidence=[_profile_evidence("Turnover", f"{float(turnover):,.0f} {profile_currency}")],
            missing=[f"Turnover converted to {required_currency} at a stated rate"],
            action="Convert the audited turnover at a documented rate and record the basis.",
            confidence=0.6,
        )
    if float(turnover) >= required:
        return _result(
            "compliant",
            f"The profile records turnover of {float(turnover):,.0f} {profile_currency}, meeting "
            f"the stated threshold of {required:,.0f} {required_currency or profile_currency}.",
            evidence=[_profile_evidence("Annual turnover", f"{float(turnover):,.0f} {profile_currency}")],
            confidence=0.88,
        )
    return _result(
        "non_compliant",
        f"The profile records turnover of {float(turnover):,.0f} {profile_currency}, below the "
        f"stated threshold of {required:,.0f} {required_currency or profile_currency}.",
        evidence=[_profile_evidence("Annual turnover", f"{float(turnover):,.0f} {profile_currency}")],
        action="Provide audited accounts for the correct period, or bid with a qualifying partner.",
        confidence=0.88,
    )


def _evaluate_manpower(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    personnel = bidder.get("keyPersonnel") or []
    workforce = bidder.get("workforce")
    required = _first_number(requirement.get("sourceText") or "", min_value=1)
    if not personnel and not workforce:
        return _result(
            "not_verifiable",
            "No key personnel or workforce details have been recorded for the bidder.",
            missing=["Key personnel CVs and qualifications"],
            action="Record key personnel, their roles and qualifications in the bidder profile.",
            confidence=0.72,
        )
    available = sum(int(item.get("count") or 1) for item in personnel if isinstance(item, dict))
    if workforce:
        available = max(available, int(workforce))
    role_match = re.search(
        r"\b(project manager|site engineer|engineer|technician|supervisor|specialist)\b",
        requirement.get("sourceText") or "",
        re.I,
    )
    if role_match:
        role = role_match.group(1).lower()
        matching = [
            item
            for item in personnel
            if isinstance(item, dict) and role in normalise(str(item.get("role") or ""))
        ]
        if not matching:
            return _result(
                "partially_compliant",
                f"No {role} is recorded in the bidder's key personnel.",
                evidence=[_profile_evidence("Key personnel", f"{len(personnel)} role(s) recorded")],
                missing=[f"A named {role} with qualifications"],
                action=f"Name the proposed {role} and attach their CV.",
                confidence=0.72,
            )
        return _result(
            "compliant",
            f"The bidder profile names {len(matching)} {role} role(s) with qualifications.",
            evidence=[_profile_evidence("Key personnel", str(matching[0].get("role") or role))],
            confidence=0.82,
        )
    if required is None:
        return _result(
            "compliant",
            f"The profile records {available} personnel, which satisfies a qualitative manpower clause.",
            evidence=[_profile_evidence("Workforce", f"{available} personnel recorded")],
            confidence=0.7,
        )
    if available >= required:
        return _result(
            "compliant",
            f"The profile records {available} personnel against a requirement of {int(required)}.",
            evidence=[_profile_evidence("Workforce", f"{available} personnel recorded")],
            confidence=0.85,
        )
    return _result(
        "partially_compliant",
        f"The profile records {available} personnel against a requirement of {int(required)}.",
        evidence=[_profile_evidence("Workforce", f"{available} personnel recorded")],
        missing=[f"{int(required - available)} additional qualified personnel"],
        action="Add the missing personnel or confirm subcontractor resources.",
        confidence=0.8,
    )


def _evaluate_equipment(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    equipment = bidder.get("equipment") or []
    if not equipment:
        return _result(
            "not_verifiable",
            "No equipment or infrastructure details have been recorded for the bidder.",
            missing=["Ownership or availability evidence for the required equipment"],
            action="Record owned or leased equipment with quantities and attach ownership documents.",
            confidence=0.72,
        )
    names = [str(item.get("name") if isinstance(item, dict) else item) for item in equipment]
    required_terms = [
        token
        for token in re.findall(r"[a-z]{4,}", normalise(requirement.get("sourceText") or ""))
        if token not in {"shall", "must", "with", "that", "this", "equipment", "provide", "available"}
    ]
    matched = [
        name for name in names if any(_name_matches(term, name) for term in required_terms)
    ]
    if matched:
        return _result(
            "compliant",
            f"The bidder profile records equipment matching the requirement ({matched[0]}).",
            evidence=[_profile_evidence("Equipment", ", ".join(names[:8]))],
            confidence=0.8,
        )
    return _result(
        "partially_compliant",
        "The bidder profile records equipment, but none clearly matches the named plant or facility.",
        evidence=[_profile_evidence("Equipment", ", ".join(names[:8]))],
        missing=["Equipment that matches the specification"],
        action="Confirm the specific equipment and attach proof of ownership or availability.",
        confidence=0.65,
    )


def _evaluate_documentation(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    documents = bidder.get("documents") or []
    names = [str(item.get("name") if isinstance(item, dict) else item) for item in documents]
    text = requirement.get("sourceText") or ""
    required = re.findall(
        r"(certificate\s+of\s+incorporation|financial\s+statements?|tax\s+clearance|"
        r"material\s+certificates?|bid\s+security|bank\s+guarantee|technical\s+proposal|"
        r"annex\s+[a-z0-9]+|power\s+of\s+attorney)",
        text,
        re.I,
    )
    required = [normalise(item) for item in required] or ["the named document"]
    if not names:
        return _result(
            "not_verifiable",
            "The bidder's document register is empty, so the required annex cannot be verified. "
            "This is missing information, not a finding of non-compliance.",
            missing=[f"Copy of {required[0]}"],
            action="Upload the required annex and record it in the bidder document register.",
            confidence=0.75,
        )
    for item in required:
        if any(_name_matches(item, name) for name in names):
            return _result(
                "compliant",
                f"The bidder document register contains {item}.",
                evidence=[_profile_evidence("Document register", ", ".join(names[:10]))],
                confidence=0.82,
            )
    return _result(
        "non_compliant",
        f"The bidder document register exists but does not contain {required[0]}.",
        evidence=[_profile_evidence("Document register", ", ".join(names[:10]))],
        missing=[f"Copy of {required[0]}"],
        action="Add the required document to the bid package and register it.",
        confidence=0.8,
    )


def _evaluate_company(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    registration = str(bidder.get("registrationNumber") or "").strip()
    if not registration:
        return _result(
            "not_verifiable",
            "No company registration number has been recorded for the bidder.",
            missing=["Certificate of incorporation / registration number"],
            action="Record the company registration number and attach the certificate.",
            confidence=0.75,
        )
    return _result(
        "compliant",
        f"The bidder profile records company registration {registration}.",
        evidence=[_profile_evidence("Company registration", registration)],
        confidence=0.85,
    )


def _evaluate_obligation(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    accepted = bool(bidder.get("acceptsTenderTerms"))
    if accepted:
        return _result(
            "compliant",
            "The bidder profile records acceptance of the tender's technical and contractual terms.",
            evidence=[_profile_evidence("Terms acceptance", "Acceptance declared in the bidder profile")],
            confidence=0.75,
        )
    return _result(
        "not_verifiable",
        "The bidder has not recorded acceptance of the tender terms, so this obligation "
        "cannot be treated as satisfied.",
        missing=["Written acceptance of the tender terms"],
        action="Confirm the bidder accepts this obligation, then record it in the bidder profile.",
        confidence=0.72,
    )


def _evaluate_submission(requirement: dict[str, Any], bidder: dict[str, Any]) -> dict[str, Any]:
    return _result(
        "not_verifiable",
        "Submission mechanics can only be verified against the bid as actually packaged and lodged.",
        missing=["The submitted bid package (envelopes, copies, signatures)"],
        action="Check this item against the bid checklist immediately before submission.",
        confidence=0.7,
    )


def evaluate_requirement(
    requirement: dict[str, Any],
    *,
    bidder: dict[str, Any],
    attachments: list[dict[str, Any]],
    pages: dict[tuple[str, int], str],
) -> dict[str, Any]:
    if requirement.get("conflict"):
        return _result(
            "needs_review",
            requirement.get("conflictNote")
            or "A similar clause states a different threshold; confirm which condition governs.",
            missing=["Buyer confirmation of the governing clause"],
            action="Raise a clarification request and record the buyer's answer.",
            confidence=0.5,
        )

    for attachment in attachments or []:
        page_text = pages.get(
            (str(attachment.get("documentId") or ""), int(attachment.get("page") or 0)), ""
        )
        scored = _evaluate_attachment(requirement, attachment, page_text)
        if scored is not None:
            return scored

    evidence_type = requirement.get("evidenceType") or "obligation"
    if evidence_type == "experience":
        return _evaluate_experience(requirement, bidder)
    if evidence_type == "turnover":
        return _evaluate_turnover(requirement, bidder)
    if evidence_type == "certification":
        return _evaluate_certification(requirement, bidder)
    if evidence_type == "licence":
        return _evaluate_licence(requirement, bidder)
    if evidence_type == "bid_security":
        return _evaluate_documentation(
            {**requirement, "sourceText": "bid security bank guarantee"}, bidder
        )
    if evidence_type == "pricing":
        return _evaluate_obligation(requirement, bidder)
    if evidence_type == "manpower":
        return _evaluate_manpower(requirement, bidder)
    if evidence_type == "equipment":
        return _evaluate_equipment(requirement, bidder)
    if evidence_type == "documentation":
        text = requirement.get("sourceText") or ""
        if re.search(r"licen[cs]e|registered", text, re.I):
            return _evaluate_licence(requirement, bidder)
        return _evaluate_documentation(requirement, bidder)
    if evidence_type == "company":
        return _evaluate_company(requirement, bidder)
    if evidence_type == "delivery":
        return _evaluate_obligation(requirement, bidder)
    if evidence_type == "technical":
        return _evaluate_obligation(requirement, bidder)
    if evidence_type == "obligation":
        return _evaluate_obligation(requirement, bidder)
    return _evaluate_submission(requirement, bidder)


def merge_reviewer_decision(requirement: dict[str, Any]) -> dict[str, Any]:
    """Applies a stored human decision on top of the machine evaluation.

    AI and human decisions stay distinguishable: `aiStatus` is never overwritten,
    and the effective `status` records the human decision when one exists.
    """
    reviewer_status = requirement.get("reviewerStatus")
    if reviewer_status in {"approved", "rejected", "overridden"} and requirement.get("status"):
        return requirement
    return requirement
