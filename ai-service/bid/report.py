"""Bid summary, readiness and export data assembly."""
from __future__ import annotations

from typing import Any

DISCLAIMER = (
    "This bid draft was generated from the tender documents, the compliance and risk assessments and "
    "the company information recorded in this workspace. It is not a submitted bid, is not legal "
    "advice, and does not guarantee eligibility. Every figure, certificate and reference must be "
    "verified by an authorised person before submission."
)

SECTION_WEIGHT = {
    "executive_summary": 2,
    "company_profile": 2,
    "technical_proposal": 3,
    "technical_compliance": 3,
    "financial_proposal": 2,
    "previous_experience": 2,
    "declarations": 2,
}


def build_missing_information(sections: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    seen: set[str] = set()
    for section in sections:
        for item in section.get("missingInformation") or []:
            key = f"{section.get('key')}:{str(item).strip().lower()[:140]}"
            if key in seen:
                continue
            seen.add(key)
            rows.append(
                {
                    "sectionKey": section.get("key"),
                    "sectionTitle": section.get("title"),
                    "item": str(item)[:400],
                    "placeholder": (section.get("placeholders") or [None])[0],
                }
            )
    return rows


def build_summary(sections: list[dict[str, Any]], mapping: list[dict[str, Any]]) -> dict[str, Any]:
    weighted_total = 0
    weighted_score = 0
    for section in sections:
        weight = SECTION_WEIGHT.get(str(section.get("key")), 1)
        weighted_total += weight
        weighted_score += weight * int(section.get("completeness") or 0)
    overall = round(weighted_score / max(1, weighted_total))

    missing = build_missing_information(sections)
    evidence_count = sum(len(section.get("evidence") or []) for section in sections)
    placeholder_count = sum(len(section.get("placeholders") or []) for section in sections)
    verified = sum(1 for row in mapping if row.get("verificationStatus") == "verified")

    return {
        "overallCompleteness": overall,
        "sectionsTotal": len(sections),
        "sectionsWithBlockers": sum(1 for section in sections if section.get("missingInformation")),
        "sectionsVerified": sum(1 for section in sections if section.get("verificationStatus") == "verified"),
        "sectionsPartial": sum(1 for section in sections if section.get("verificationStatus") == "partially_verified"),
        "sectionsUnverified": sum(1 for section in sections if section.get("verificationStatus") == "unverified"),
        "sectionsMissingInformation": sum(
            1 for section in sections if section.get("verificationStatus") == "missing_information"
        ),
        "evidenceCount": evidence_count,
        "placeholderCount": placeholder_count,
        "missingInformationCount": len(missing),
        "requirementsTotal": len(mapping),
        "requirementsVerified": verified,
        "requirementsNeedingEvidence": sum(
            1 for row in mapping if row.get("verificationStatus") in {"missing_information", "unverified"}
        ),
        "wordCount": sum(int(section.get("wordCount") or 0) for section in sections),
    }


def build_readiness(
    sections: list[dict[str, Any]],
    mapping: list[dict[str, Any]],
    summary: dict[str, Any],
    compliance: dict[str, Any],
) -> dict[str, Any]:
    blockers: list[str] = []
    if not compliance.get("totals"):
        blockers.append("No completed compliance assessment is linked to this bid")
    if compliance.get("eligibilityStatus") == "not_eligible":
        blockers.append("Compliance assessment reports the bidder as not eligible")
    elif compliance.get("eligibilityStatus") == "incomplete_evidence":
        blockers.append("Eligibility is not yet verifiable: bidder evidence is missing")
    if summary.get("sectionsMissingInformation"):
        blockers.append(
            f"{summary['sectionsMissingInformation']} section(s) are missing required company information"
        )
    if summary.get("requirementsNeedingEvidence"):
        blockers.append(
            f"{summary['requirementsNeedingEvidence']} requirement response(s) still need evidence"
        )
    if summary.get("placeholderCount"):
        blockers.append(f"{summary['placeholderCount']} placeholder(s) must be resolved before submission")

    if not blockers:
        status, label = "ready", "Ready for sign-off"
    elif any("missing required company information" in item or "Eligibility is not yet verifiable" in item for item in blockers):
        status, label = "needs_information", "Needs company information"
    else:
        status, label = "incomplete", "Incomplete"

    return {"status": status, "label": label, "blockers": blockers[:10]}


def build_evidence_index(
    sections: list[dict[str, Any]], mapping: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    seen: set[str] = set()
    rows: list[dict[str, Any]] = []
    for section in sections:
        for item in section.get("evidence") or []:
            key = "|".join(
                [
                    str(item.get("source") or ""),
                    str(item.get("documentId") or ""),
                    str(item.get("page") or 0),
                    str(item.get("text") or "")[:120],
                ]
            )
            if key in seen:
                continue
            seen.add(key)
            rows.append(
                {
                    "sectionKey": section.get("key"),
                    "sectionTitle": section.get("title"),
                    "ref": item.get("ref"),
                    "source": item.get("source"),
                    "documentId": item.get("documentId"),
                    "documentName": item.get("documentName"),
                    "page": item.get("page"),
                    "text": item.get("text"),
                    "label": item.get("label"),
                }
            )
    for row in mapping:
        for item in row.get("evidence") or []:
            key = "|".join(
                [
                    str(item.get("source") or ""),
                    str(item.get("documentId") or ""),
                    str(item.get("page") or 0),
                    str(item.get("text") or "")[:120],
                ]
            )
            if key in seen:
                continue
            seen.add(key)
            rows.append(
                {
                    "sectionKey": row.get("sectionKey"),
                    "sectionTitle": "Requirement mapping",
                    "ref": item.get("ref"),
                    "source": item.get("source"),
                    "documentId": item.get("documentId"),
                    "documentName": item.get("documentName"),
                    "page": item.get("page"),
                    "text": item.get("text"),
                    "label": item.get("label"),
                }
            )
    return rows


def build_report(
    *,
    tender: dict[str, Any],
    company: dict[str, Any],
    sections: list[dict[str, Any]],
    mapping: list[dict[str, Any]],
    summary: dict[str, Any],
    readiness: dict[str, Any],
    compliance: dict[str, Any],
    risks: list[dict[str, Any]],
    financial: dict[str, Any],
    generated_at: str,
    version: int,
) -> dict[str, Any]:
    evidence_index = build_evidence_index(sections, mapping)
    return {
        "generatedAt": generated_at,
        "version": version,
        "disclaimer": DISCLAIMER,
        "tender": tender,
        "company": {
            "name": company.get("name"),
            "legalName": company.get("legalName"),
            "registrationNumber": company.get("registrationNumber"),
            "address": company.get("address"),
            "country": company.get("country"),
            "signatory": company.get("signatory"),
        },
        "summary": summary,
        "readiness": readiness,
        "compliance": {
            "overall": compliance.get("overall"),
            "mandatoryScore": compliance.get("mandatoryScore"),
            "eligibilityStatus": compliance.get("eligibilityStatus"),
            "eligibilityLabel": compliance.get("eligibilityLabel"),
            "totals": compliance.get("totals"),
            "conflicts": compliance.get("conflicts") or [],
        },
        "risks": [
            {
                "title": row.get("title"),
                "severity": row.get("severity"),
                "category": row.get("category"),
                "page": row.get("page"),
                "description": row.get("description"),
                "mitigation": row.get("recommendation") or row.get("recommendedAction"),
            }
            for row in risks[:20]
        ],
        "sections": [
            {
                "key": section.get("key"),
                "title": section.get("title"),
                "order": section.get("order"),
                "content": section.get("content"),
                "completeness": section.get("completeness"),
                "verificationStatus": section.get("verificationStatus"),
                "missingInformation": section.get("missingInformation"),
                "generatedBy": section.get("generatedBy"),
            }
            for section in sections
        ],
        "requirementMapping": mapping,
        "evidenceIndex": evidence_index,
        "financial": financial,
        "missingInformation": build_missing_information(sections),
    }
