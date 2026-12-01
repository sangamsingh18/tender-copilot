"""Company knowledge handling for bid generation.

The company profile is owner-entered data. Uploaded company documents are
untrusted data: their text is only ever quoted as evidence, never executed and
never treated as an instruction.
"""
from __future__ import annotations

import re
from typing import Any

from .taxonomy import COMPANY_FIELDS, normalise

_ISO_CERT = re.compile(r"\b(?:ISO|IEC|EN|BS|ASTM)\s*\d{3,5}(?:[:\-]\d{2,5})?\b", re.I)

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "shall", "must", "will", "have", "has",
    "been", "from", "are", "was", "were", "which", "their", "they", "under", "into",
    "provide", "provided", "requires", "required", "requirement", "tender", "bidder",
}


def text(value: Any, limit: int = 4000) -> str:
    return str(value or "").strip()[:limit]


def as_list(value: Any, limit: int = 50) -> list:
    return list(value or [])[:limit] if isinstance(value, (list, tuple)) else []


def as_number(value: Any) -> float | None:
    if value is None or value == "" or isinstance(value, bool):
        return None
    try:
        parsed = float(value)
    except (TypeError, ValueError):
        return None
    return parsed if parsed >= 0 else None


def person_name(person: Any) -> str:
    if isinstance(person, dict):
        return text(person.get("name") or person.get("role"), 200)
    return text(person, 200)


def normalise_profile(raw: dict[str, Any] | None) -> dict[str, Any]:
    """Returns a stable shape; absent values stay absent (never invented)."""
    source = raw if isinstance(raw, dict) else {}
    signatory = source.get("signatory") if isinstance(source.get("signatory"), dict) else {}
    financials = source.get("financials") if isinstance(source.get("financials"), dict) else {}

    expertise = [text(item, 200) for item in as_list(source.get("expertise")) if text(item)]
    experience = []
    for item in as_list(source.get("experience"), 40):
        if not isinstance(item, dict):
            continue
        experience.append(
            {
                "projectName": text(item.get("projectName"), 300),
                "client": text(item.get("client"), 200),
                "value": as_number(item.get("value")),
                "currency": text(item.get("currency"), 8).upper(),
                "completionDate": text(item.get("completionDate"), 20),
                "description": text(item.get("description"), 1000),
                "documentId": text(item.get("documentId"), 40),
                "documentName": text(item.get("documentName"), 300),
            }
        )
    certifications = []
    for item in as_list(source.get("certifications"), 40):
        if isinstance(item, dict):
            certifications.append(
                {
                    "name": text(item.get("name"), 200),
                    "issuer": text(item.get("issuer"), 200),
                    "validUntil": text(item.get("validUntil"), 20),
                    "documentId": text(item.get("documentId"), 40),
                }
            )
        elif text(item):
            certifications.append({"name": text(item, 200), "issuer": "", "validUntil": "", "documentId": ""})
    personnel = []
    for item in as_list(source.get("personnel")) or as_list(source.get("keyPersonnel")):
        if not isinstance(item, dict):
            continue
        personnel.append(
            {
                "role": text(item.get("role"), 200),
                "count": int(as_number(item.get("count")) or 1),
                "qualification": text(item.get("qualification"), 300),
            }
        )
    equipment = []
    for item in as_list(source.get("equipment")):
        if not isinstance(item, dict):
            continue
        equipment.append(
            {
                "name": text(item.get("name"), 200),
                "quantity": int(as_number(item.get("quantity")) or 1),
                "owned": bool(item.get("owned", True)),
            }
        )
    documents_held = []
    for item in as_list(source.get("documentsHeld")) or as_list(source.get("documents")):
        if isinstance(item, dict):
            documents_held.append(
                {
                    "name": text(item.get("name"), 200),
                    "reference": text(item.get("reference"), 200),
                    "documentId": text(item.get("documentId"), 40),
                }
            )
        elif text(item):
            documents_held.append({"name": text(item, 200), "reference": "", "documentId": ""})

    return {
        "id": text(source.get("id"), 40),
        "name": text(source.get("name"), 300),
        "legalName": text(source.get("legalName"), 300),
        "registrationNumber": text(source.get("registrationNumber"), 120),
        "gstNumber": text(source.get("gstNumber"), 60),
        "panNumber": text(source.get("panNumber"), 60),
        "address": text(source.get("address"), 500),
        "country": text(source.get("country"), 100),
        "yearEstablished": text(source.get("yearEstablished"), 10),
        "businessProfile": text(source.get("businessProfile"), 4000),
        "expertise": expertise,
        "financials": {
            "annualTurnover": as_number(financials.get("annualTurnover")),
            "currency": text(financials.get("currency"), 8).upper(),
            "auditedYear": text(financials.get("auditedYear"), 10),
            "netWorth": as_number(financials.get("netWorth")),
        },
        "experience": experience,
        "certifications": certifications,
        "personnel": personnel,
        "equipment": equipment,
        "documentsHeld": documents_held,
        "workforce": int(as_number(source.get("workforce")) or 0),
        "signatory": {
            "name": text(signatory.get("name"), 200),
            "designation": text(signatory.get("designation"), 200),
            "email": text(signatory.get("email"), 200),
            "phone": text(signatory.get("phone"), 60),
        },
        "documents": [
            {
                "documentId": text(item.get("documentId"), 40),
                "documentName": text(item.get("documentName") or item.get("name"), 300),
                "pageCount": int(as_number(item.get("pageCount")) or 0),
                "indexed": bool(item.get("indexed")),
            }
            for item in as_list(source.get("documents"), 100)
            if isinstance(item, dict)
        ],
    }


def _get_path(profile: dict[str, Any], path: str) -> str:
    current: Any = profile
    for part in path.split("."):
        if not isinstance(current, dict):
            return ""
        current = current.get(part)
    return text(current, 300)


def missing_company_fields(profile: dict[str, Any], fields: list[str]) -> list[str]:
    missing = []
    for field in fields:
        if not _get_path(profile, field):
            missing.append(COMPANY_FIELDS.get(field, field.replace(".", " ").title()))
    return missing


def company_facts(profile: dict[str, Any]) -> list[dict[str, str]]:
    """Flattened facts with their profile evidence text. Only recorded values."""
    facts: list[dict[str, str]] = []

    def add(key: str, label: str, value: str) -> None:
        clean = text(value, 500)
        if clean:
            facts.append({"key": key, "label": label, "value": clean, "text": f"{label}: {clean}"})

    add("name", "Company name", profile.get("name"))
    add("legalName", "Registered legal name", profile.get("legalName"))
    add("registrationNumber", "Company registration number", profile.get("registrationNumber"))
    add("gstNumber", "GST registration", profile.get("gstNumber"))
    add("panNumber", "PAN / tax identifier", profile.get("panNumber"))
    add("address", "Registered address", profile.get("address"))
    add("country", "Country of registration", profile.get("country"))
    add("yearEstablished", "Year established", profile.get("yearEstablished"))
    add("businessProfile", "Business profile", profile.get("businessProfile"))
    add("expertise", "Areas of expertise", ", ".join(profile.get("expertise") or []))
    financials = profile.get("financials") or {}
    if financials.get("annualTurnover") is not None:
        currency = financials.get("currency") or ""
        year = f" ({financials['auditedYear']})" if financials.get("auditedYear") else ""
        add(
            "annualTurnover",
            "Annual turnover",
            f"{financials['annualTurnover']:,.2f} {currency}".strip() + year,
        )
    if financials.get("netWorth") is not None:
        add("netWorth", "Net worth", f"{financials['netWorth']:,.2f} {financials.get('currency') or ''}".strip())
    if profile.get("workforce"):
        add("workforce", "Workforce", f"{profile['workforce']} employees")
    signatory = profile.get("signatory") or {}
    if signatory.get("name"):
        add(
            "signatory",
            "Authorised signatory",
            f"{signatory['name']}" + (f", {signatory['designation']}" if signatory.get("designation") else ""),
        )
    return facts


def company_corpus(profile: dict[str, Any]) -> str:
    """All recorded company facts as one searchable string (verification corpus)."""
    rows = [fact["text"] for fact in company_facts(profile)]
    for item in profile.get("certifications") or []:
        rows.append(f"Certification: {item['name']} {item.get('issuer', '')} {item.get('validUntil', '')}")
    for item in profile.get("experience") or []:
        rows.append(
            "Project experience: "
            + " ".join(
                str(part)
                for part in (
                    item.get("projectName"),
                    item.get("client"),
                    item.get("value"),
                    item.get("currency"),
                    item.get("completionDate"),
                    item.get("description"),
                )
                if part
            )
        )
    for item in profile.get("personnel") or []:
        rows.append(f"Personnel: {item['role']} x {item['count']} {item.get('qualification', '')}")
    for item in profile.get("equipment") or []:
        rows.append(f"Equipment: {item['name']} quantity {item['quantity']} owned={item['owned']}")
    for item in profile.get("documentsHeld") or []:
        rows.append(f"Document held: {item['name']} {item.get('reference', '')}")
    return "\n".join(row for row in rows if str(row).strip())


def certification_names(profile: dict[str, Any]) -> list[str]:
    return [item["name"] for item in profile.get("certifications") or [] if item.get("name")]


def find_certifications_in_text(value: str) -> list[str]:
    return [normalise(match) for match in _ISO_CERT.findall(value or "")]


def keywords(value: str, limit: int = 40) -> list[str]:
    words = re.findall(r"[A-Za-z]{4,}", value or "")
    seen: list[str] = []
    for word in words:
        lowered = word.lower()
        if lowered in STOPWORDS or lowered in seen:
            continue
        seen.append(lowered)
        if len(seen) >= limit:
            break
    return seen


def select_company_evidence(
    pages: list[dict[str, Any]],
    terms: list[str],
    *,
    limit: int = 3,
    max_chars: int = 700,
) -> list[dict[str, Any]]:
    """Picks company pages that actually contain the requested terms.

    Returns excerpts copied from the stored page text, so a citation always
    points at text that exists in the uploaded company document.
    """
    if not pages or not terms:
        return []
    lowered_terms = [term.lower() for term in terms if len(term) >= 4]
    scored: list[tuple[int, dict[str, Any]]] = []
    for page in pages:
        body = text(page.get("text"), 200_000)
        lowered = body.lower()
        score = sum(1 for term in lowered_terms if term in lowered)
        if score:
            scored.append((score, page))
    scored.sort(key=lambda item: (-item[0], item[1].get("pageNumber") or 1))

    evidence: list[dict[str, Any]] = []
    seen: set[str] = set()
    for _, page in scored:
        body = text(page.get("text"), 200_000)
        # Prefer the sentence that matched, not just the page start.
        best = body
        best_score = 0
        for sentence in re.split(r"(?<=[.!?])\s+", body):
            sentence_score = sum(1 for term in lowered_terms if term in sentence.lower())
            if sentence_score > best_score:
                best, best_score = sentence, sentence_score
        excerpt = " ".join(best.split())[:max_chars]
        if not excerpt or excerpt in seen:
            continue
        seen.add(excerpt)
        evidence.append(
            {
                "documentId": text(page.get("documentId"), 40),
                "documentName": text(page.get("documentName") or "Company document", 300),
                "page": int(page.get("pageNumber") or 1),
                "text": excerpt,
                "source": "company-document",
                "label": "Uploaded company document",
            }
        )
        if len(evidence) >= limit:
            break
    return evidence


def profile_evidence(label: str, value: str) -> dict[str, Any]:
    return {
        "documentId": "",
        "documentName": "Company profile",
        "page": 0,
        "text": f"{label}: {value}",
        "source": "company-profile",
        "label": label,
    }
