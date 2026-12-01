"""Compliance taxonomy, requirement classification rules and scoring defaults.

A requirement is classified from the text that was actually extracted by the
Phase 4 document pipeline. Classification never invents a requirement: it only
labels an existing clause, and the literal clause remains the quotable source.
"""
from __future__ import annotations

import re
from dataclasses import dataclass

# Twelve tender requirement categories (Phase 7 section 3).
CATEGORIES: dict[str, dict[str, object]] = {
    "technical": {
        "label": "Technical",
        "description": "Specifications, standards, performance and acceptance conditions.",
        "group": "Technical",
    },
    "financial": {
        "label": "Financial",
        "description": "Bid security, turnover, pricing, payment and guarantees.",
        "group": "Financial",
    },
    "legal": {
        "label": "Legal",
        "description": "Governing law, liability, indemnity, confidentiality and penalties.",
        "group": "Legal",
    },
    "company_eligibility": {
        "label": "Company Eligibility",
        "description": "Legal entity, registration, tax standing and general eligibility.",
        "group": "Eligibility",
    },
    "experience": {
        "label": "Experience",
        "description": "Years of experience, similar contracts and past performance.",
        "group": "Eligibility",
    },
    "certifications": {
        "label": "Certifications and Registrations",
        "description": "ISO and product certifications, professional registrations.",
        "group": "Eligibility",
    },
    "manpower": {
        "label": "Manpower",
        "description": "Key personnel, staffing levels and qualifications.",
        "group": "Operational",
    },
    "equipment": {
        "label": "Equipment and Infrastructure",
        "description": "Plant, machinery, tools, facilities and infrastructure.",
        "group": "Operational",
    },
    "documentation": {
        "label": "Documentation",
        "description": "Documents and annexes that must accompany the bid.",
        "group": "Documentation",
    },
    "submission": {
        "label": "Submission",
        "description": "Submission format, envelopes, deadline and clarification rules.",
        "group": "Documentation",
    },
    "delivery": {
        "label": "Delivery and Execution",
        "description": "Completion periods, delivery, warranty and maintenance obligations.",
        "group": "Operational",
    },
    "other": {
        "label": "Other Mandatory Conditions",
        "description": "Mandatory conditions that do not fit another category.",
        "group": "Other",
    },
}

CATEGORY_ORDER = list(CATEGORIES.keys())

# Evaluation statuses (Phase 7 section 4).
STATUSES = (
    "compliant",
    "partially_compliant",
    "non_compliant",
    "needs_review",
    "not_verifiable",
)

STATUS_LABELS = {
    "compliant": "Compliant",
    "partially_compliant": "Partially compliant",
    "non_compliant": "Non-compliant",
    "needs_review": "Needs review",
    "not_verifiable": "Not verifiable",
}

PRIORITIES = ("mandatory", "important", "optional")

# Default importance weights, editable by an administrator and snapshotted per
# assessment (Phase 7 section 5).
DEFAULT_IMPORTANCE_WEIGHTS = {"mandatory": 3, "important": 2, "optional": 1}

# Status contribution to the weighted compliance score.
STATUS_VALUES = {
    "compliant": 1.0,
    "partially_compliant": 0.5,
    "non_compliant": 0.0,
    "needs_review": 0.0,
    "not_verifiable": 0.0,
}


@dataclass(frozen=True)
class ClassificationRule:
    category: str
    evidence_type: str
    patterns: tuple[str, ...]
    confidence: float


# Ordered: the first matching rule wins, so specific categories come first.
CLASSIFICATION_RULES: tuple[ClassificationRule, ...] = (
    # A document that must accompany the bid is documentation even when its name
    # contains the word "certificate".
    ClassificationRule(
        "documentation",
        "documentation",
        (
            r"\bcertificate\s+of\s+incorporation\b",
            r"\b(?:shall|must|is\s+to)\s+be\s+(?:attached|submitted|provided)\b",
            r"\b(?:submit|attach|provide)\b[^.]{0,60}\b(?:certificat(?:e|es|ion|ions)|annex(?:es|ure)?|cop(?:y|ies)|statement)\b",
        ),
        0.87,
    ),
    ClassificationRule(
        "certifications",
        "licence",
        (
            r"\b(?:valid\s+)?(?:[a-z]+\s+){0,4}licen[cs]e\b",
            r"\bregistered\s+(?:with|under)\s+the\b[^.]{0,60}\b(?:authority|board|council|commission)\b",
        ),
        0.86,
    ),
    ClassificationRule(
        "certifications",
        "certification",
        (
            r"\bISO\s*\d{3,5}\b",
            r"\bIEC\s*\d{3,5}\b",
            r"\bcertif(?:ied|ication|icate|icates|ications)\b",
            r"\baccredit(?:ed|ation)\b",
        ),
        0.88,
    ),
    ClassificationRule(
        "delivery",
        "delivery",
        (
            r"\bwarrant(?:y|ies)\b",
            r"\bmaintenance\s+services?\b",
        ),
        0.84,
    ),
    ClassificationRule(
        "experience",
        "experience",
        (
            r"\b(?:minimum|at\s+least)\s+(?:of\s+)?\d{1,2}\s+years?\b",
            r"\b\d{1,2}\s+years?\s+(?:of\s+)?(?:relevant\s+|proven\s+)?experience\b",
            r"\bsimilar\s+(?:projects?|contracts?|assignments?)\b",
            r"\bpast\s+performance\b",
            r"\btrack\s+record\b",
        ),
        0.86,
    ),
    ClassificationRule(
        "manpower",
        "manpower",
        (
            r"\bkey\s+personnel\b",
            r"\bmanpower\b",
            r"\b(?:staff|personnel|employees|engineers?)\b[^.]{0,60}\b(?:minimum|at\s+least|\d+)\b",
            r"\bcurriculum\s+vitae\b|\bCVs?\b",
            r"\bproject\s+manager\b[^.]{0,60}\b(?:qualification|experience)\b",
        ),
        0.8,
    ),
    ClassificationRule(
        "equipment",
        "equipment",
        (
            r"\bequipment\b",
            r"\bmachinery\b",
            r"\bplant\b[^.]{0,40}\b(?:owned|available|capacity)\b",
            r"\btools?\b[^.]{0,40}\b(?:owned|available)\b",
            r"\blaborator(?:y|ies)\b",
            r"\bfacilit(?:y|ies)\b",
        ),
        0.76,
    ),
    ClassificationRule(
        "submission",
        "submission",
        (
            r"\bsealed\s+envelope",
            r"\bsubmission\s+(?:requirements?|deadline|date|format)\b",
            r"\bclarification\s+requests?\b",
            r"\b(?:technical|financial)\s+proposal\b",
            r"\b(?:shall|must)\s+be\s+submitted\b",
            r"\blate\s+(?:bids?|submissions?)\b",
        ),
        0.85,
    ),
    ClassificationRule(
        "documentation",
        "documentation",
        (
            r"\b(?:submit|attach|provide)\b[^.]{0,60}\b(?:certificat(?:e|es|ion|ions)|annex(?:es|ure)?|document|copy|statement)\b",
            r"\bcertificate\s+of\s+incorporation\b",
            r"\b(?:audited\s+)?financial\s+statements?\b",
            r"\b(?:attach|annex(?:ure)?)\b",
            r"\btax\s+(?:clearance|compliance)\b",
        ),
        0.84,
    ),
    ClassificationRule(
        "financial",
        "turnover",
        (
            r"\b(?:annual\s+)?turnover\b",
            r"\bfinancial\s+capacity\b",
            r"\baudited\s+accounts\b",
        ),
        0.87,
    ),
    ClassificationRule(
        "financial",
        "bid_security",
        (
            r"\b(?:bid|tender)\s+security\b",
            r"\bearnest\s+money\b|\bEMD\b",
            r"\bbank\s+guarantee\b",
            r"\bbid\s+bond\b",
        ),
        0.9,
    ),
    ClassificationRule(
        "financial",
        "pricing",
        (
            r"\bprices?\b[^.]{0,80}\b(?:quoted|valid|currency|USD|EUR)\b",
            r"\bpayment\s+(?:terms|shall|schedule)\b",
            r"\b(?:advance|progress)\s+payment\b",
        ),
        0.82,
    ),
    ClassificationRule(
        "legal",
        "obligation",
        (
            r"\bgoverned\s+by\s+the\s+laws?\b",
            r"\b(?:liabilit|indemnif)",
            r"\bconfidential(?:ity)?\b",
            r"\bterminat(?:e|ion)\b",
            r"\barbitrat(?:e|ion)\b|\bjurisdiction\b",
            r"\bliquidated\s+damages\b",
            r"\bpenalt(?:y|ies)\b",
        ),
        0.84,
    ),
    ClassificationRule(
        "delivery",
        "delivery",
        (
            r"\b(?:completed?|completion|deliver(?:y|ed)?)\b[^.]{0,80}\b(?:within|days|months|period)\b",
            r"\bwarrant(?:y|ies)\b",
            r"\bmaintenance\s+services?\b",
            r"\bservice\s+level\b",
            r"\binspect(?:ion)?\b[^.]{0,40}\bannually\b",
        ),
        0.83,
    ),
    ClassificationRule(
        "technical",
        "technical",
        (
            r"\btechnical\s+specification",
            r"\b(?:shall|must)\s+comply\s+with\b",
            r"\bcapacity\s+of\b",
            r"\bperformance\s+(?:requirement|standard)\b",
            r"\bacceptance\s+(?:test|criteria)\b",
        ),
        0.8,
    ),
    ClassificationRule(
        "company_eligibility",
        "company",
        (
            r"\bbidders?\s+(?:must|shall)\s+(?:be|have|hold|provide)\b",
            r"\beligibility\s+criteria\b",
            r"\bregistered\s+(?:company|entity|business)\b",
            r"\blegal\s+entity\b",
            r"\bjoint\s+venture\b",
        ),
        0.8,
    ),
)

# Retrieval probes used only when the pipeline has no extracted requirements.
CATEGORY_QUERIES: dict[str, tuple[str, ...]] = {
    "technical": ("technical specifications standards performance requirements",),
    "financial": ("bid security turnover financial statements payment terms",),
    "legal": ("governing law liability indemnity confidentiality penalties",),
    "company_eligibility": ("bidder eligibility registration legal entity",),
    "experience": ("minimum years experience similar projects past performance",),
    "certifications": ("ISO certification registration licence certificate",),
    "manpower": ("key personnel manpower staff qualifications CV",),
    "equipment": ("equipment machinery plant facilities tools",),
    "documentation": ("submit attach annex certificate financial statements",),
    "submission": ("sealed envelope submission deadline clarification proposal",),
    "delivery": ("completion period delivery warranty maintenance",),
    "other": ("mandatory conditions required shall",),
}

MANDATORY_PATTERN = re.compile(
    r"\b(?:shall|must|required|mandatory|will\s+be\s+required|is\s+required)\b", re.I
)
OPTIONAL_PATTERN = re.compile(
    r"\b(?:optional|desirable|preferred|may|should|advantageous|not\s+mandatory)\b", re.I
)
IMPORTANT_PATTERN = re.compile(
    r"\b(?:evaluated|scored|assessment\s+criteria|points?|weight(?:ed|ing)?)\b", re.I
)

MONTHS = (
    "january|february|march|april|may|june|july|august|september|october|november|december"
    "|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec"
)
DATE_PATTERN = re.compile(
    rf"\b(?:\d{{1,2}}\s+(?:{MONTHS})\.?\s+\d{{4}}|\d{{1,2}}[/-]\d{{1,2}}[/-]\d{{2,4}}|"
    rf"(?:{MONTHS})\s+\d{{1,2}},?\s+\d{{4}})\b",
    re.I,
)

NUMBER_WORDS = {
    "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7,
    "eight": 8, "nine": 9, "ten": 10, "eleven": 11, "twelve": 12, "fifteen": 15,
    "eighteen": 18, "twenty": 20, "twenty-four": 24, "thirty": 30, "forty": 40,
    "forty-five": 45, "sixty": 60, "ninety": 90, "hundred": 100,
}
NUMBER_WORD_RE = re.compile(
    r"\b(" + "|".join(sorted((re.escape(w) for w in NUMBER_WORDS), key=len, reverse=True)) + r")\b",
    re.I,
)


def digitise(text: str) -> str:
    return NUMBER_WORD_RE.sub(lambda m: str(NUMBER_WORDS[m.group(1).lower()]), text or "")


def normalise(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().lower())
