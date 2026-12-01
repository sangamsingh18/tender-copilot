"""Bid-response taxonomy: sections, placeholders and verification states.

Every constant here is used both by the deterministic generator and by the
verification layer, so a section can never claim more than the sources allow.
"""
from __future__ import annotations

# Ordered bid sections. The order drives section numbering in exports.
SECTIONS: list[dict] = [
    {"key": "executive_summary", "title": "Executive Summary", "order": 1, "group": "Introduction"},
    {"key": "company_introduction", "title": "Company Introduction", "order": 2, "group": "Introduction"},
    {"key": "company_profile", "title": "Company Profile", "order": 3, "group": "Introduction"},
    {"key": "understanding_requirements", "title": "Understanding of Tender Requirements", "order": 4, "group": "Technical"},
    {"key": "technical_proposal", "title": "Technical Proposal", "order": 5, "group": "Technical"},
    {"key": "methodology_approach", "title": "Methodology and Approach", "order": 6, "group": "Technical"},
    {"key": "implementation_plan", "title": "Project Implementation Plan", "order": 7, "group": "Technical"},
    {"key": "project_timeline", "title": "Project Timeline", "order": 8, "group": "Technical"},
    {"key": "team_manpower", "title": "Team and Manpower Details", "order": 9, "group": "Technical"},
    {"key": "previous_experience", "title": "Previous Project Experience", "order": 10, "group": "Experience"},
    {"key": "quality_assurance", "title": "Quality Assurance Plan", "order": 11, "group": "Technical"},
    {"key": "risk_mitigation", "title": "Risk Mitigation Plan", "order": 12, "group": "Technical"},
    {"key": "technical_compliance", "title": "Technical Compliance Response", "order": 13, "group": "Compliance"},
    {"key": "financial_proposal", "title": "Financial Proposal Draft", "order": 14, "group": "Commercial"},
    {"key": "declarations", "title": "Declaration and Undertakings", "order": 15, "group": "Compliance"},
    {"key": "document_checklist", "title": "Supporting Document Checklist", "order": 16, "group": "Compliance"},
]

SECTION_KEYS = [section["key"] for section in SECTIONS]
SECTION_TITLES = {section["key"]: section["title"] for section in SECTIONS}
REQUIRED_SECTIONS = SECTION_KEYS

# Placeholders are the only way a section may point at missing information.
PLACEHOLDERS = {
    "company": "[COMPANY INFORMATION REQUIRED]",
    "financial": "[FINANCIAL DATA REQUIRED]",
    "certificate": "[SUPPORTING CERTIFICATE REQUIRED]",
    "experience": "[PROJECT EXPERIENCE REQUIRED]",
    "personnel": "[PERSONNEL DETAILS REQUIRED]",
    "equipment": "[EQUIPMENT DETAILS REQUIRED]",
    "signatory": "[SIGNATORY DETAILS REQUIRED]",
    "evidence": "[EVIDENCE REQUIRED]",
    "reference": "[REFERENCE DETAILS REQUIRED]",
    "schedule": "[SCHEDULE DATA REQUIRED]",
}

PLACEHOLDER_VALUES = set(PLACEHOLDERS.values())

# Generation / review workflow states shared with Node.
BID_STATUSES = [
    "draft",
    "generating",
    "generated",
    "under_review",
    "approved",
    "ready_for_export",
    "generation_failed",
    "needs_information",
    "rejected",
]

VERIFICATION_STATES = ["verified", "partially_verified", "unverified", "missing_information"]
COMPLETENESS_LEVELS = ["empty", "incomplete", "partial", "substantial", "complete"]

# Requirement category -> the section that carries its written response.
CATEGORY_SECTION = {
    "technical": "technical_proposal",
    "financial": "financial_proposal",
    "legal": "declarations",
    "company_eligibility": "company_profile",
    "experience": "previous_experience",
    "certifications": "technical_compliance",
    "manpower": "team_manpower",
    "equipment": "methodology_approach",
    "documentation": "document_checklist",
    "submission": "document_checklist",
    "delivery": "implementation_plan",
    "other": "technical_compliance",
}

# Sections that carry company-identity facts and what they need from the profile.
COMPANY_FIELDS = {
    "name": "Company name",
    "legalName": "Legal name",
    "registrationNumber": "Registration number",
    "gstNumber": "GST registration",
    "panNumber": "PAN / tax identifier",
    "address": "Registered address",
    "country": "Country",
    "yearEstablished": "Year established",
    "businessProfile": "Business profile",
    "signatory.name": "Authorised signatory",
    "signatory.designation": "Signatory designation",
}


def section_definition(key: str) -> dict:
    for section in SECTIONS:
        if section["key"] == key:
            return section
    return {"key": key, "title": key.replace("_", " ").title(), "order": 99, "group": "Other"}


def completeness_level(score: int) -> str:
    if score <= 0:
        return "empty"
    if score < 40:
        return "incomplete"
    if score < 70:
        return "partial"
    if score < 90:
        return "substantial"
    return "complete"


def placeholder_for(kind: str) -> str:
    return PLACEHOLDERS.get(kind, PLACEHOLDERS["evidence"])


def normalise(value: object) -> str:
    return " ".join(str(value or "").lower().split())
