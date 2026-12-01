"""Deterministic bid-section generation.

The rules engine is the primary generator: it composes each section only from
tender clauses, compliance findings, risk findings and recorded company facts.
Optional LLM polish happens later and must pass the same verification; it can
never introduce a value that is absent from these sources.
"""
from __future__ import annotations

from typing import Any

from .company import (
    certification_names,
    company_corpus,
    company_facts,
    keywords,
    missing_company_fields,
    normalise_profile,
    profile_evidence,
    select_company_evidence,
)
from .grounding import claims_list, placeholder_notice, strip_injection, unsupported_claims
from .taxonomy import (
    CATEGORY_SECTION,
    PLACEHOLDERS,
    SECTION_KEYS,
    completeness_level as level_for,
    normalise,
    placeholder_for,
    section_definition,
)

STATUS_LABELS = {
    "compliant": "Compliant",
    "partially_compliant": "Partially compliant",
    "non_compliant": "Non-compliant",
    "needs_review": "Needs review",
    "not_verifiable": "Not verifiable from available evidence",
}

SEVERITY_WEIGHT = {"critical": 5, "high": 4, "medium": 3, "moderate": 2, "low": 1}


class _Evidence:
    """Per-section evidence registry. Markers are stable within a section."""

    def __init__(self, existing: list[dict[str, Any]] | None = None) -> None:
        self.items: list[dict[str, Any]] = []
        self._keys: dict[str, str] = {}
        for item in existing or []:
            self.add(item)

    def add(self, item: dict[str, Any]) -> str:
        key = "|".join(
            [
                str(item.get("documentId") or ""),
                str(item.get("page") or 0),
                str(item.get("source") or ""),
                str(item.get("text") or "")[:200],
            ]
        )
        if key in self._keys:
            return self._keys[key]
        ref = f"E{len(self.items) + 1}"
        entry = {
            "ref": ref,
            "documentId": str(item.get("documentId") or ""),
            "documentName": str(item.get("documentName") or ""),
            "page": int(item.get("page") or 0),
            "text": strip_injection(str(item.get("text") or ""))[:1200],
            "source": str(item.get("source") or "tender"),
            "label": str(item.get("label") or ""),
        }
        if not entry["text"]:
            return ""
        self.items.append(entry)
        self._keys[key] = ref
        return ref

    def marker(self, item: dict[str, Any]) -> str:
        ref = self.add(item)
        return f" [{ref}]" if ref else ""


def _tender_evidence(context: dict[str, Any], label: str) -> dict[str, Any]:
    return {
        "documentId": "",
        "documentName": "Tender information",
        "page": 0,
        "text": label,
        "source": "tender",
        "label": "Tender information",
    }


def _requirement_evidence(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "documentId": str(row.get("sourceDocumentId") or ""),
        "documentName": str(row.get("sourceDocumentName") or "Tender document"),
        "page": int(row.get("sourcePage") or 0),
        "text": strip_injection(str(row.get("sourceText") or "")),
        "source": "tender",
        "label": f"Tender clause {row.get('requirementId') or ''}".strip(),
    }


def _compliance_evidence(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "documentId": "",
        "documentName": "Compliance assessment",
        "page": 0,
        "text": (
            f"{row.get('requirementId') or ''} {row.get('title') or ''} - "
            f"{STATUS_LABELS.get(row.get('status'), row.get('status'))}: "
            f"{row.get('explanation') or ''}"
        ),
        "source": "compliance",
        "label": f"Compliance {row.get('status') or ''}",
    }


def _risk_evidence(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "documentId": "",
        "documentName": "Risk assessment",
        "page": 0,
        "text": (
            f"{row.get('title') or 'Risk'} ({row.get('severity') or ''}): "
            f"{row.get('description') or ''}"
        ),
        "source": "risk",
        "label": f"{row.get('category') or 'Risk'} risk",
    }


def _format_money(value: Any, currency: str = "") -> str:
    try:
        amount = float(value)
    except (TypeError, ValueError):
        return ""
    if amount <= 0:
        return ""
    return f"{amount:,.2f} {currency}".strip()


def _bullet_list(lines: list[str]) -> str:
    return "\n".join(f"- {line}" for line in lines if line)


def _number_list(lines: list[str]) -> str:
    return "\n".join(f"{index}. {line}" for index, line in enumerate(lines, start=1) if line)


class BidContext:
    def __init__(self, payload: dict[str, Any]) -> None:
        self.tender = payload.get("tender") or {}
        self.company = normalise_profile(payload.get("company") or {})
        self.requirements = [row for row in payload.get("requirements") or [] if isinstance(row, dict)]
        self.compliance_summary = payload.get("compliance") or {}
        self.risks = [row for row in payload.get("risks") or [] if isinstance(row, dict)]
        self.company_pages = [row for row in payload.get("companyPages") or [] if isinstance(row, dict)]
        self.company_documents = payload.get("companyDocuments") or []
        self.financial = payload.get("financial") or {}
        self.retrieved = [row for row in payload.get("companyEvidence") or [] if isinstance(row, dict)]
        self.tender_pages = [row for row in payload.get("tenderPages") or [] if isinstance(row, dict)]
        self._corpus_cache: str | None = None

    # -- derived facts ------------------------------------------------------
    @property
    def company_name(self) -> str:
        return self.company.get("legalName") or self.company.get("name") or ""

    @property
    def reference(self) -> str:
        return str(self.tender.get("referenceNumber") or "")

    @property
    def deadline_label(self) -> str:
        raw = self.tender.get("submissionDeadline")
        if not raw:
            return ""
        return str(raw)[:10]

    def requirements_by_category(self, *categories: str) -> list[dict[str, Any]]:
        wanted = set(categories)
        return [row for row in self.requirements if row.get("category") in wanted]

    def compliance_text(self) -> str:
        summary = self.compliance_summary or {}
        parts = []
        if summary.get("overall") is not None:
            parts.append(f"overall compliance {summary.get('overall')}%")
        if summary.get("mandatoryScore") is not None:
            parts.append(f"mandatory compliance {summary.get('mandatoryScore')}%")
        if summary.get("eligibilityLabel"):
            parts.append(f"eligibility: {summary.get('eligibilityLabel')}")
        return ", ".join(parts)

    def corpus(self) -> str:
        if self._corpus_cache is not None:
            return self._corpus_cache
        chunks = [company_corpus(self.company)]
        for row in self.requirements:
            chunks.append(str(row.get("sourceText") or ""))
            chunks.append(str(row.get("title") or ""))
            chunks.append(str(row.get("explanation") or ""))
        for row in self.risks:
            chunks.append(" ".join(str(row.get(key) or "") for key in ("title", "description", "evidenceText", "recommendation")))
        for page in self.company_pages:
            chunks.append(str(page.get("text") or ""))
        for page in self.tender_pages:
            chunks.append(str(page.get("text") or ""))
        for row in self.retrieved:
            chunks.append(str(row.get("text") or ""))
        for key in ("title", "referenceNumber", "buyer", "category", "description"):
            chunks.append(str(self.tender.get(key) or ""))
        chunks.append(self.compliance_text())
        chunks.append(str(self.tender.get("estimatedValue") or ""))
        chunks.append(str(self.tender.get("currency") or ""))
        chunks.append(str(self.tender.get("submissionDeadline") or ""))
        chunks.append(str(self.tender.get("referenceNumber") or ""))
        chunks.append(self.financial_text())
        self._corpus_cache = "\n".join(chunk for chunk in chunks if str(chunk).strip())
        return self._corpus_cache

    def financial_text(self) -> str:
        lines = []
        for item in self.financial.get("items") or []:
            if not isinstance(item, dict):
                continue
            lines.append(
                f"{item.get('description') or ''} quantity {item.get('quantity') or ''} "
                f"{item.get('unit') or ''} unit price {item.get('unitPrice') or ''} "
                f"total {item.get('lineTotal') or ''} tax {item.get('taxAmount') or ''}"
            )
        totals = self.financial.get("totals") or {}
        for key, value in totals.items():
            lines.append(f"{key} {value}")
        if self.financial.get("currency"):
            lines.append(f"currency {self.financial.get('currency')}")
        if self.financial.get("notes"):
            lines.append(str(self.financial.get("notes")))
        return "\n".join(lines)

    # -- company helpers ----------------------------------------------------
    def company_evidence_pool(self) -> list[dict[str, Any]]:
        pool = []
        for row in self.retrieved:
            pool.append(
                {
                    "documentId": row.get("documentId"),
                    "documentName": row.get("documentName") or "Company document",
                    "page": row.get("pageStart") or row.get("page") or 1,
                    "text": row.get("text") or row.get("excerpt") or "",
                    "source": "company-document",
                    "label": "Indexed company evidence",
                }
            )
        return pool


def _evidence_for_terms(
    context: BidContext, evidence: _Evidence, terms: list[str], *, limit: int = 3
) -> list[str]:
    markers: list[str] = []
    for item in select_company_evidence(context.company_pages, terms, limit=limit):
        marker = evidence.marker(item)
        if marker:
            markers.append(marker.strip())
    if not markers:
        for row in context.company_evidence_pool():
            lowered = normalise(f"{row.get('documentName')} {row.get('text')}")
            if any(term.lower() in lowered for term in terms if len(term) >= 4):
                marker = evidence.marker(row)
                if marker:
                    markers.append(marker.strip())
                    break
    return markers


def _company_doc_summary(context: BidContext) -> str:
    documents = context.company_documents
    if not documents:
        return ""
    rows = [
        f"{doc.get('documentName') or doc.get('name') or 'Document'}"
        + (f" ({doc.get('pageCount')} pages)" if doc.get("pageCount") else "")
        for doc in documents[:12]
    ]
    return _bullet_list(rows)


def _section(
    context: BidContext,
    key: str,
    evidence: _Evidence,
    body: list[str],
    missing: list[str],
    *,
    completeness: int,
    verification: str = "partially_verified",
) -> dict[str, Any]:
    definition = section_definition(key)
    content = "\n\n".join(part for part in body if part and part.strip())
    claims = claims_list(content, evidence.items)
    unsupported = unsupported_claims(content, [context.corpus()])
    if unsupported:
        verification = "unverified"
        missing = missing + [
            f"Unsupported claim removed before export: {row['claim']} ({row['reason']})" for row in unsupported
        ]
    score = 0 if not content.strip() else max(0, min(100, completeness))
    if content.strip() and not evidence.items:
        verification = "unverified" if verification == "verified" else verification
    return {
        "key": definition["key"],
        "title": definition["title"],
        "order": definition["order"],
        "group": definition["group"],
        "content": content.strip(),
        "evidence": evidence.items,
        "missingInformation": [item for item in missing if item],
        "completeness": score,
        "completenessLevel": level_for(score),
        "verificationStatus": verification,
        "claims": claims,
        "unsupportedClaims": unsupported,
        "placeholders": sorted({p for p in PLACEHOLDERS.values() if p in content}),
        "wordCount": len(content.split()) if content.strip() else 0,
        "charCount": len(content.strip()),
        "generatedBy": "rules",
    }


def _identity_section_body(context: BidContext, evidence: _Evidence) -> list[str]:
    company = context.company
    facts = {fact["key"]: fact for fact in company_facts(company)}
    body: list[str] = []
    if context.company_name:
        body.append(
            f"{context.company_name} is pleased to submit this response to "
            f"{context.tender.get('title') or 'the tender'}"
            + (f" (reference {context.reference})" if context.reference else "")
            + (f" issued by {context.tender.get('buyer')}" if context.tender.get("buyer") else "")
            + "."
        )
        marker = evidence.marker(
            profile_evidence(
                "Company identity",
                ", ".join(
                    part
                    for part in (
                        context.company_name,
                        company.get("registrationNumber"),
                        company.get("country"),
                    )
                    if part
                ),
            )
        )
        if marker:
            body[-1] += f" [{marker}]"
    else:
        body.append(placeholder_notice(["Company name"], "company"))

    if company.get("businessProfile"):
        body.append(f"**Business profile.** {company['businessProfile']}")
        marker = evidence.marker(profile_evidence("Business profile", company["businessProfile"]))
        if marker:
            body[-1] += f" [{marker}]"
    if company.get("expertise"):
        body.append("**Areas of expertise.**")
        body.append(_bullet_list(company["expertise"]))
    return body


def build_executive_summary(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    missing: list[str] = []
    body: list[str] = []
    summary = context.compliance_summary or {}
    totals = summary.get("totals") or {}

    if context.company_name:
        body.append(
            f"# Executive Summary\n\n{context.company_name} submits this bid for "
            f"**{context.tender.get('title') or 'the tender'}**"
            + (f", reference {context.reference}" if context.reference else "")
            + (f", issued by {context.tender.get('buyer')}" if context.tender.get("buyer") else "")
            + "."
        )
    else:
        missing.append("Company name")
        body.append("# Executive Summary\n\n" + placeholder_notice(["Company name"], "company"))

    overview_bits = []
    if context.tender.get("category"):
        overview_bits.append(f"Category: {context.tender['category']}")
    if context.deadline_label:
        overview_bits.append(f"Submission deadline: {context.deadline_label}")
    if overview_bits:
        body.append("**Tender overview.** " + ". ".join(overview_bits) + ".")
        body[-1] += evidence.marker(_tender_evidence(context, ". ".join(overview_bits)))

    if totals:
        marker = evidence.marker(
            _tender_evidence(
                context,
                f"Compliance summary: {context.compliance_text()}. "
                f"{totals.get('compliant') or 0} compliant, "
                f"{totals.get('partiallyCompliant') or 0} partially compliant, "
                f"{totals.get('nonCompliant') or 0} non-compliant, "
                f"{totals.get('notVerifiable') or 0} not verifiable.",
            )
        )
        body.append(
            "**Compliance position.** "
            f"Of {totals.get('total') or 0} assessed requirements, "
            f"{totals.get('compliant') or 0} are compliant, "
            f"{totals.get('partiallyCompliant') or 0} partially compliant, "
            f"{totals.get('nonCompliant') or 0} non-compliant and "
            f"{totals.get('notVerifiable') or 0} could not be verified from the available company "
            f"information. {context.compliance_text()}"
            + (f" [{marker}]" if marker else "")
            + "."
        )
        if totals.get("nonCompliant"):
            missing.append(
                f"{totals.get('nonCompliant')} requirement(s) are non-compliant and need correction before submission"
            )
        if totals.get("notVerifiable"):
            missing.append(
                f"Evidence is missing for {totals.get('notVerifiable')} requirement(s)"
            )
    else:
        body.append(
            "No completed compliance assessment is linked to this draft. Run the compliance "
            "assessment before relying on any eligibility statement."
        )
        missing.append("Completed compliance assessment")

    tailored = [
        row
        for row in context.requirements
        if row.get("status") == "compliant" and row.get("priority") in {"mandatory", "important"}
    ]
    if tailored:
        lines = []
        for row in tailored[:6]:
            marker = evidence.marker(_compliance_evidence(row))
            lines.append(
                f"{row.get('title')}" + (f" [{marker}]" if marker else "")
            )
        body.append("**Key compliance strengths.**")
        body.append(_bullet_list(lines))

    critical_risks = sorted(
        [row for row in context.risks if row.get("severity") in {"critical", "high"}],
        key=lambda row: -SEVERITY_WEIGHT.get(str(row.get("severity")), 0),
    )
    if critical_risks:
        body.append(
            f"**Risk position.** {len(critical_risks)} critical or high tender risk(s) were identified "
            "and are addressed in the Risk Mitigation Plan."
        )
        marker = evidence.marker(_risk_evidence(critical_risks[0]))
        if marker:
            body[-1] += f" [{marker}]"
    elif context.risks:
        body.append("**Risk position.** No critical or high tender risks were identified in the latest assessment.")
    else:
        body.append(
            "**Risk position.** No completed risk assessment is linked to this draft; tender risks "
            "have not yet been assessed."
        )

    completeness = 45 + (20 if context.company_name else 0) + (20 if totals else 0) + (5 if tailored else 0)
    return _section(
        context,
        "executive_summary",
        evidence,
        body,
        missing,
        completeness=completeness,
        verification="partially_verified" if context.company_name else "missing_information",
    )


def build_company_introduction(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    missing = missing_company_fields(context.company, ["name", "businessProfile"])
    body = ["# Company Introduction"]
    body.extend(_identity_section_body(context, evidence))

    markers = _evidence_for_terms(context, evidence, ["company profile", "introduction", "about us", "established"])
    if markers:
        body.append("**Supporting company documentation.** " + " ".join(f"[{ref}]" for ref in markers))

    documents = _company_doc_summary(context)
    if documents:
        body.append("**Company documents held on file.**")
        body.append(documents)
    else:
        body.append(placeholder_for("evidence") + " No company documents have been uploaded to the knowledge base yet.")
        missing.append("Uploaded company profile document")

    completeness = 40 + (25 if context.company_name else 0) + (15 if context.company.get("businessProfile") else 0)
    return _section(
        context,
        "company_introduction",
        evidence,
        body,
        missing,
        completeness=completeness,
        verification="verified" if context.company_name and context.company.get("businessProfile") else "partially_verified",
    )


def build_company_profile(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    company = context.company
    missing = missing_company_fields(
        company,
        ["name", "registrationNumber", "gstNumber", "panNumber", "address", "yearEstablished"],
    )
    body = ["# Company Profile"]
    rows: list[str] = []

    def row(label: str, value: Any) -> None:
        clean = str(value or "").strip()
        if clean:
            marker = evidence.marker(profile_evidence(label, clean))
            rows.append(f"| {label} | {clean}" + (f" [{marker}]" if marker else "") + " |")
        else:
            rows.append(f"| {label} | {placeholder_for('company')} |")

    row("Company name", context.company_name)
    row("Legal name", company.get("legalName"))
    row("Registration number", company.get("registrationNumber"))
    row("GST registration", company.get("gstNumber"))
    row("PAN / tax identifier", company.get("panNumber"))
    row("Registered address", company.get("address"))
    row("Country", company.get("country"))
    row("Year established", company.get("yearEstablished"))

    financials = company.get("financials") or {}
    turnover = _format_money(financials.get("annualTurnover"), financials.get("currency") or "")
    row("Annual turnover", turnover)
    if financials.get("auditedYear"):
        row("Audited year", financials.get("auditedYear"))
    if company.get("workforce"):
        row("Workforce", f"{company['workforce']} employees")

    body.append("| Field | Recorded value |")
    body.append("| --- | --- |")
    body.extend(rows)

    if company.get("expertise"):
        body.append("**Areas of expertise.**")
        body.append(_bullet_list(company["expertise"]))

    certifications = company.get("certifications") or []
    if certifications:
        body.append("**Certifications and registrations.**")
        body.append(
            _bullet_list(
                [
                    f"{item['name']}"
                    + (f" - issued by {item['issuer']}" if item.get("issuer") else "")
                    + (f", valid until {item['validUntil']}" if item.get("validUntil") else "")
                    for item in certifications
                ]
            )
        )
        markers = _evidence_for_terms(context, evidence, certification_names(context.company) + ["certificate"])
        if markers:
            body.append("Supporting certificate evidence: " + " ".join(f"[{ref}]" for ref in markers))
    else:
        body.append(placeholder_for("certificate") + " No certifications or registrations are recorded.")
        missing.append("Certifications and registrations")

    documents = _company_doc_summary(context)
    if documents:
        body.append("**Company document register.**")
        body.append(documents)

    if missing:
        body.append(
            "The following company details are not recorded and must be completed before submission: "
            + ", ".join(missing)
            + "."
        )

    completeness = 30 + (10 if context.company_name else 0)
    completeness += 8 * sum(
        1
        for value in (
            company.get("registrationNumber"),
            company.get("gstNumber"),
            company.get("panNumber"),
            company.get("address"),
            company.get("yearEstablished"),
            turnover,
            certifications,
        )
        if value
    )
    return _section(
        context,
        "company_profile",
        evidence,
        body,
        missing,
        completeness=min(100, completeness),
        verification="verified" if len(missing) == 0 else "partially_verified",
    )


def build_understanding_requirements(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Understanding of Tender Requirements"]
    missing: list[str] = []
    total = len(context.requirements)
    if not total:
        body.append(
            placeholder_for("evidence")
            + " No extracted tender requirements are available. Reprocess the tender documents first."
        )
        missing.append("Extracted tender requirements")
        return _section(
            context, "understanding_requirements", evidence, body, missing, completeness=10, verification="missing_information"
        )

    by_category: dict[str, list[dict[str, Any]]] = {}
    for row in context.requirements:
        by_category.setdefault(str(row.get("category") or "other"), []).append(row)

    body.append(
        f"The tender contains {total} extracted requirement(s) across {len(by_category)} categor(ies). "
        "Each requirement is quoted with its document and page so the response can be checked against "
        "the original clause."
    )
    for category, rows in sorted(by_category.items(), key=lambda item: (-len(item[1]), item[0])):
        label = rows[0].get("categoryLabel") or category.replace("_", " ").title()
        mandatory = sum(1 for row in rows if row.get("priority") == "mandatory" or row.get("mandatory"))
        body.append(f"## {label}")
        body.append(f"{len(rows)} requirement(s), {mandatory} mandatory.")
        examples = sorted(
            rows,
            key=lambda row: (0 if row.get("priority") == "mandatory" else 1, int(row.get("sourcePage") or 0)),
        )[:4]
        lines = []
        for row in examples:
            marker = evidence.marker(_requirement_evidence(row))
            clause = " ".join(str(row.get("sourceText") or "").split())[:220]
            lines.append(
                f"\"{clause}\" ({row.get('sourceDocumentName') or 'Tender'} p. {row.get('sourcePage')})"
                + (f" [{marker}]" if marker else "")
            )
        body.append(_bullet_list(lines))

    conflicts = [
        row for row in context.requirements if row.get("conflict") or row.get("conflictNote")
    ]
    if conflicts:
        body.append("## Conflicting clauses")
        body.append(
            "The following clauses conflict and require written clarification from the buyer before "
            "they are relied upon."
        )
        body.append(_bullet_list([str(row.get("conflictNote") or row.get("title")) for row in conflicts[:8]]))
        missing.append("Buyer clarification of conflicting clauses")
    return _section(
        context,
        "understanding_requirements",
        evidence,
        body,
        missing,
        completeness=60 + (15 if conflicts == [] else 0),
        verification="verified" if evidence.items else "unverified",
    )


def build_technical_proposal(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Technical Proposal"]
    missing: list[str] = []
    technical = context.requirements_by_category("technical") or context.requirements
    body.append(
        "This proposal responds to the technical requirements extracted from the tender. Each response "
        "states what has been verified from the company's recorded information; requirements without "
        "supporting evidence are marked as such rather than asserted."
    )
    if technical:
        body.append("## Technical requirements and our position")
        for row in technical[:20]:
            marker = evidence.marker(_requirement_evidence(row))
            status = STATUS_LABELS.get(str(row.get("status")), str(row.get("status")))
            body.append(f"### {row.get('requirementId') or ''} {row.get('title')}")
            body.append(
                f"Tender clause: \"{' '.join(str(row.get('sourceText') or '').split())[:300]}\" "
                f"({row.get('sourceDocumentName') or 'Tender'} p. {row.get('sourcePage')})."
                + (f" [{marker}]" if marker else "")
            )
            if row.get("status") == "compliant":
                body.append(f"**Our response.** {row.get('explanation') or 'This requirement is met by the recorded company information.'}")
            elif row.get("status") == "partially_compliant":
                body.append(
                    f"**Our response.** Partially addressed. {row.get('explanation') or ''} "
                    f"{placeholder_for('evidence')}"
                )
                missing.append(f"Complete evidence for {row.get('title')}")
            else:
                body.append(
                    f"**Our response.** {placeholder_for('evidence')} "
                    f"{row.get('recommendedAction') or 'Evidence must be provided before this requirement can be confirmed.'}"
                )
                missing.append(f"Evidence for {row.get('title')} ({status})")
    else:
        body.append(placeholder_for("evidence") + " No technical requirements were extracted from the tender.")

    if context.company.get("expertise"):
        body.append("## Relevant expertise")
        body.append(_bullet_list(context.company["expertise"]))

    markers = _evidence_for_terms(context, evidence, keywords(context.tender.get("title") or "") + ["technical", "method"])
    if markers:
        body.append("## Supporting technical documentation")
        body.append(" ".join(f"[{ref}]" for ref in markers))
    return _section(
        context,
        "technical_proposal",
        evidence,
        body,
        missing,
        completeness=45 + (20 if technical else 0) + (10 if context.company.get("expertise") else 0),
        verification="partially_verified",
    )


def build_methodology(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Methodology and Approach"]
    missing: list[str] = []
    body.append(
        "The delivery approach follows the tender's own execution, delivery and quality conditions. "
        "It is presented in phases so the buyer can map each activity to the stated requirements."
    )
    phases = [
        (
            "Mobilisation and contract start",
            "Confirm scope, nominate the contract manager, mobilise the team and agree the communication "
            "and reporting protocol with the buyer.",
        ),
        (
            "Planning and design",
            "Prepare the detailed work plan, risk register and quality plan, and obtain buyer approval "
            "before execution begins.",
        ),
        (
            "Execution",
            "Deliver the scope in line with the technical specifications and the tender's delivery "
            "requirements, with progress reported against the agreed milestones.",
        ),
        (
            "Quality control",
            "Apply inspection and acceptance checks at each stage; non-conformities are corrected before "
            "the next milestone.",
        ),
        (
            "Handover and close-out",
            "Deliver final documentation, training where required, and the completion certificate, then "
            "close the contract and support the defects period.",
        ),
    ]
    body.append("## Delivery phases")
    for index, (title, description) in enumerate(phases, start=1):
        body.append(f"### Phase {index}: {title}")
        body.append(description)

    equipment = context.company.get("equipment") or []
    if equipment:
        body.append("## Plant, equipment and infrastructure")
        body.append(
            _bullet_list(
                [
                    f"{item['name']} - quantity {item['quantity']} ({'owned' if item['owned'] else 'leased/available'})"
                    for item in equipment
                ]
            )
        )
    else:
        body.append("## Plant, equipment and infrastructure")
        body.append(placeholder_for("equipment") + " No equipment or infrastructure has been recorded.")
        missing.append("Equipment and infrastructure details")

    delivery = context.requirements_by_category("delivery")
    if delivery:
        body.append("## Tender delivery conditions")
        lines = []
        for row in delivery[:6]:
            marker = evidence.marker(_requirement_evidence(row))
            lines.append(
                f"{row.get('title')} ({row.get('sourceDocumentName') or 'Tender'} p. {row.get('sourcePage')})"
                + (f" [{marker}]" if marker else "")
            )
        body.append(_bullet_list(lines))

    completeness = 45 + (15 if equipment else 0) + (10 if delivery else 0)
    return _section(
        context, "methodology_approach", evidence, body, missing, completeness=completeness, verification="partially_verified"
    )


def build_implementation_plan(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Project Implementation Plan"]
    missing: list[str] = []
    body.append(
        "The implementation plan sequences mobilisation, approvals, delivery and handover. Dates are "
        "only stated where the tender itself fixes them; detailed scheduling requires the buyer's "
        "contract start date."
    )
    steps = [
        "Contract award and kick-off meeting; confirm scope, contacts and reporting lines.",
        "Mobilise resources, equipment and subcontractors as recorded in this bid.",
        "Submit the detailed work programme and quality plan for buyer approval.",
        "Execute the scope against the technical specifications and inspection points.",
        "Report progress at the agreed frequency and manage variations through written instruction.",
        "Commission, test and hand over, then provide the defects-period support.",
    ]
    body.append("## Implementation sequence")
    body.append(_number_list(steps))

    if context.deadline_label:
        marker = evidence.marker(
            _tender_evidence(context, f"Tender submission deadline: {context.deadline_label}")
        )
        body.append(f"## Tender milestone\n\nSubmission deadline: {context.deadline_label}." + (f" [{marker}]" if marker else ""))

    body.append("## Detailed schedule")
    body.append(
        placeholder_for("schedule")
        + " A dated programme cannot be produced until the contract start date and milestone dates are confirmed."
    )
    missing.append("Buyer-confirmed start date and milestone dates")

    delivery = context.requirements_by_category("delivery")
    if delivery:
        body.append("## Delivery obligations reflected in this plan")
        body.append(
            _bullet_list(
                [
                    f"{row.get('title')} ({row.get('sourceDocumentName') or 'Tender'} p. {row.get('sourcePage')})"
                    for row in delivery[:6]
                ]
            )
        )
    return _section(
        context, "implementation_plan", evidence, body, missing, completeness=55, verification="partially_verified"
    )


def build_project_timeline(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Project Timeline"]
    missing: list[str] = []
    if context.deadline_label:
        marker = evidence.marker(_tender_evidence(context, f"Submission deadline: {context.deadline_label}"))
        body.append(f"- Tender submission deadline: {context.deadline_label}" + (f" [{marker}]" if marker else ""))
    else:
        body.append("- Tender submission deadline: not stated in the tender information provided.")
        missing.append("Tender submission deadline")

    timeline_requirements = [
        row
        for row in context.requirements
        if "timeline" in str(row.get("title") or "").lower()
        or "completion period" in str(row.get("sourceText") or "").lower()
        or "within" in str(row.get("sourceText") or "").lower()
        and "days" in str(row.get("sourceText") or "").lower()
    ]
    for row in timeline_requirements[:6]:
        marker = evidence.marker(_requirement_evidence(row))
        body.append(
            f"- {row.get('title')} ({row.get('sourceDocumentName') or 'Tender'} p. {row.get('sourcePage')})"
            + (f" [{marker}]" if marker else "")
        )

    body.append("")
    body.append(
        placeholder_for("schedule")
        + " A dated delivery programme requires the contract start date, which the tender does not provide."
    )
    missing.append("Contract start date for a dated programme")
    return _section(
        context, "project_timeline", evidence, body, missing, completeness=35, verification="partially_verified"
    )


def build_team(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Team and Manpower Details"]
    missing: list[str] = []
    personnel = context.company.get("personnel") or []
    if personnel:
        body.append("| Role | Number | Qualification |")
        body.append("| --- | --- | --- |")
        for item in personnel:
            marker = evidence.marker(
                profile_evidence("Key personnel", f"{item['role']} x {item['count']} {item.get('qualification') or ''}")
            )
            body.append(
                f"| {item['role']} | {item['count']} | {item.get('qualification') or 'Not recorded'}"
                + (f" [{marker}]" if marker else "")
                + " |"
            )
    else:
        body.append(placeholder_for("personnel") + " No key personnel have been recorded.")
        missing.append("Key personnel, roles and qualifications")

    if context.company.get("workforce"):
        marker = evidence.marker(profile_evidence("Workforce", f"{context.company['workforce']} employees"))
        body.append(f"Total workforce recorded: {context.company['workforce']} employees." + (f" [{marker}]" if marker else ""))

    manpower = context.requirements_by_category("manpower")
    if manpower:
        body.append("## Tender manpower requirements")
        body.append(
            _bullet_list(
                [
                    f"{row.get('title')} - {STATUS_LABELS.get(str(row.get('status')), row.get('status'))}"
                    for row in manpower[:8]
                ]
            )
        )
        if any(row.get("status") != "compliant" for row in manpower):
            missing.append("Personnel evidence for unmet manpower requirements")

    return _section(
        context,
        "team_manpower",
        evidence,
        body,
        missing,
        completeness=40 + (30 if personnel else 0) + (10 if context.company.get("workforce") else 0),
        verification="partially_verified" if personnel else "missing_information",
    )


def build_experience(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Previous Project Experience"]
    missing: list[str] = []
    experience = context.company.get("experience") or []
    if experience:
        body.append(
            "The projects below are recorded in the company knowledge base. Only recorded projects "
            "are listed; no reference project has been invented."
        )
        for index, item in enumerate(experience[:12], start=1):
            value = _format_money(item.get("value"), item.get("currency") or "")
            marker = evidence.marker(
                profile_evidence(
                    "Project experience",
                    " | ".join(
                        part
                        for part in (
                            item.get("projectName"),
                            item.get("client"),
                            value,
                            item.get("completionDate"),
                            item.get("description"),
                        )
                        if part
                    ),
                )
            )
            body.append(f"### {index}. {item.get('projectName') or 'Recorded project'}")
            if item.get("client"):
                body.append(f"- Client: {item['client']}")
            if value:
                body.append(f"- Contract value: {value}")
            if item.get("completionDate"):
                body.append(f"- Completion: {item['completionDate']}")
            if item.get("description"):
                body.append(f"- Scope: {item['description']}")
            if item.get("documentName"):
                body.append(f"- Reference document: {item['documentName']}")
            if marker:
                body.append(f"- Evidence: [{marker}]")
    else:
        body.append(placeholder_for("experience") + " No previous project experience has been recorded.")
        missing.append("Previous project experience with client references and completion certificates")

    markers = _evidence_for_terms(context, evidence, ["completion certificate", "work order", "experience"])
    if markers:
        body.append("## Supporting experience documents")
        body.append(" ".join(f"[{ref}]" for ref in markers))

    experience_requirements = context.requirements_by_category("experience")
    if experience_requirements:
        body.append("## Experience requirements in the tender")
        body.append(
            _bullet_list(
                [
                    f"{row.get('title')} - {STATUS_LABELS.get(str(row.get('status')), row.get('status'))}"
                    for row in experience_requirements[:8]
                ]
            )
        )
    return _section(
        context,
        "previous_experience",
        evidence,
        body,
        missing,
        completeness=30 + (45 if experience else 0) + (10 if markers else 0),
        verification="partially_verified" if experience else "missing_information",
    )


def build_quality(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Quality Assurance Plan"]
    missing: list[str] = []
    body.append(
        "Quality is controlled through documented procedures, inspection at defined hold points and "
        "corrective action before acceptance."
    )
    body.append("## Quality controls")
    body.append(
        _bullet_list(
            [
                "Documented inspection and test plan agreed with the buyer before execution.",
                "Material and workmanship checks against the technical specifications.",
                "Non-conformance register with root-cause analysis and verified corrective action.",
                "Monthly quality reporting and a final acceptance inspection before handover.",
            ]
        )
    )
    certifications = context.company.get("certifications") or []
    if certifications:
        body.append("## Certified management systems")
        body.append(_bullet_list([item["name"] for item in certifications]))
        markers = _evidence_for_terms(context, evidence, certification_names(context.company) + ["quality", "ISO"])
        if markers:
            body.append("Certificate evidence: " + " ".join(f"[{ref}]" for ref in markers))
    else:
        body.append(placeholder_for("certificate") + " No quality certification has been recorded.")
        missing.append("Quality management certification (for example ISO 9001)")

    quality_requirements = [
        row
        for row in context.requirements
        if "quality" in str(row.get("sourceText") or "").lower()
        or "inspection" in str(row.get("sourceText") or "").lower()
    ]
    if quality_requirements:
        body.append("## Tender quality conditions")
        body.append(_bullet_list([f"{row.get('title')} (p. {row.get('sourcePage')})" for row in quality_requirements[:6]]))
    return _section(
        context,
        "quality_assurance",
        evidence,
        body,
        missing,
        completeness=50 + (20 if certifications else 0),
        verification="partially_verified",
    )


def build_risk_mitigation(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Risk Mitigation Plan"]
    missing: list[str] = []
    risks = sorted(
        context.risks,
        key=lambda row: (
            -SEVERITY_WEIGHT.get(str(row.get("severity")), 0),
            int(row.get("page") or 0),
        ),
    )
    if risks:
        body.append(
            f"The latest tender risk assessment identified {len(risks)} finding(s). Each mitigation below "
            "responds to a recorded finding; the tender page is cited where one exists."
        )
        for row in risks[:10]:
            marker = evidence.marker(_risk_evidence(row))
            body.append(f"### {row.get('title') or 'Tender risk'} - {str(row.get('severity') or '').upper()}")
            if row.get("description"):
                body.append(str(row["description"]))
            mitigation = (
                row.get("recommendation")
                or row.get("recommendedAction")
                or row.get("mitigation")
                or "Mitigation to be agreed with the contract manager before submission."
            )
            body.append(f"**Mitigation.** {mitigation}")
            if row.get("page"):
                body.append(f"Tender reference: page {row['page']}.")
            if marker:
                body.append(f"Evidence: [{marker}]")
        if any(str(row.get("severity")) in {"critical", "high"} for row in risks):
            missing.append("Buyer clarification or priced contingency for critical tender risks")
    else:
        body.append(
            "No completed risk assessment is linked to this draft, so tender risks are not yet "
            "evidenced. Run the risk assessment before submission."
        )
        missing.append("Completed tender risk assessment")
        body.append(
            _bullet_list(
                [
                    "Commercial: price validity and payment terms reviewed before submission.",
                    "Delivery: programme float maintained and supplier commitments confirmed in writing.",
                    "Compliance: every mandatory requirement tracked in the compliance matrix.",
                ]
            )
        )
    return _section(
        context,
        "risk_mitigation",
        evidence,
        body,
        missing,
        completeness=40 + (40 if risks else 0),
        verification="verified" if risks else "partially_verified",
    )


def _requirement_response(row: dict[str, Any]) -> tuple[str, str, list[str]]:
    """Returns (response text, verification state, missing information)."""
    status = str(row.get("status") or "")
    title = str(row.get("title") or "the requirement")
    explanation = str(row.get("explanation") or "")
    missing: list[str] = []

    if status == "compliant":
        return (
            f"We confirm compliance with {title}. {explanation}".strip(),
            "verified",
            missing,
        )
    if status == "partially_compliant":
        missing.append(f"Complete evidence for {title}")
        return (
            f"We partially address {title}. {explanation} Further evidence is required before this can be "
            f"confirmed as fully compliant. {placeholder_for('evidence')}".strip(),
            "partially_verified",
            missing,
        )
    if status == "not_verifiable":
        missing.append(f"Evidence for {title}")
        return (
            f"{placeholder_for('evidence')} The available company information does not allow {title} to be "
            f"verified. This is missing information, not an admission that the requirement cannot be met.",
            "missing_information",
            missing,
        )
    if status == "needs_review":
        missing.append(f"Review of {title}")
        return (
            f"{placeholder_for('evidence')} {title} requires review before a response can be confirmed. "
            f"{explanation}".strip(),
            "unverified",
            missing,
        )
    missing.append(f"Correction for {title}")
    return (
        f"{placeholder_for('evidence')} {title} is currently assessed as non-compliant. "
        f"{row.get('recommendedAction') or 'Correct the shortfall before submission.'}",
        "unverified",
        missing,
    )


def build_technical_compliance(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Technical Compliance Response"]
    missing: list[str] = []
    rows = context.requirements[:40]
    if not rows:
        body.append(placeholder_for("evidence") + " No tender requirements are available to answer.")
        missing.append("Extracted tender requirements")
        return _section(
            context, "technical_compliance", evidence, body, missing, completeness=10, verification="missing_information"
        )

    body.append(
        "Each row maps one tender clause to the response position. Statuses come from the latest "
        "compliance assessment and are not upgraded by this draft."
    )
    body.append("| Ref | Requirement | Priority | Position | Evidence |")
    body.append("| --- | --- | --- | --- | --- |")
    counts = {"verified": 0, "partially_verified": 0, "unverified": 0, "missing_information": 0}
    for row in rows:
        response, verification, row_missing = _requirement_response(row)
        counts[verification] = counts.get(verification, 0) + 1
        missing.extend(row_missing)
        marker = evidence.marker(_requirement_evidence(row))
        summary = f"{STATUS_LABELS.get(str(row.get('status')), row.get('status'))}. {response}"
        summary = summary.replace("|", "/")[:400]
        body.append(
            f"| {row.get('requirementId') or ''} | {str(row.get('title') or '').replace('|', '/')[:120]} "
            f"| {row.get('priority') or ''} | {summary} | {'[' + marker + ']' if marker else '—'} |"
        )

    body.append("")
    body.append(
        f"Summary: {counts['verified']} verified, {counts['partially_verified']} partially verified, "
        f"{counts['unverified']} unverified and {counts['missing_information']} missing information."
    )
    completeness = min(95, 20 + round(70 * counts["verified"] / max(1, len(rows))))
    verification = (
        "verified"
        if counts["unverified"] == 0 and counts["missing_information"] == 0
        else "partially_verified"
        if counts["verified"] or counts["partially_verified"]
        else "missing_information"
    )
    return _section(
        context,
        "technical_compliance",
        evidence,
        body,
        missing,
        completeness=completeness,
        verification=verification,
    )


def build_financial_proposal(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Financial Proposal Draft"]
    missing: list[str] = []
    financial = context.financial or {}
    items = [item for item in financial.get("items") or [] if isinstance(item, dict)]
    totals = financial.get("totals") or {}
    currency = financial.get("currency") or context.tender.get("currency") or ""

    estimated = _format_money(context.tender.get("estimatedValue"), context.tender.get("currency") or "")
    if estimated:
        marker = evidence.marker(_tender_evidence(context, f"Tender estimated value: {estimated}"))
        body.append(f"The tender states an estimated value of {estimated}." + (f" [{marker}]" if marker else ""))
    else:
        body.append("The tender does not state an estimated contract value.")

    financial_requirements = context.requirements_by_category("financial")
    if financial_requirements:
        body.append("## Financial requirements")
        body.append(
            _bullet_list(
                [
                    f"{row.get('title')} ({row.get('sourceDocumentName') or 'Tender'} p. {row.get('sourcePage')})"
                    for row in financial_requirements[:8]
                ]
            )
        )

    if items:
        status = financial.get("status") or "draft"
        body.append(f"## Priced schedule ({status})")
        body.append("| # | Description | Qty | Unit | Unit price | Line total | Tax | Total |")
        body.append("| --- | --- | --- | --- | --- | --- | --- | --- |")
        for index, item in enumerate(items, start=1):
            body.append(
                f"| {index} | {str(item.get('description') or '').replace('|', '/')[:120]} "
                f"| {item.get('quantity') or ''} | {item.get('unit') or ''} "
                f"| {item.get('unitPrice') or ''} | {item.get('lineTotal') or ''} "
                f"| {item.get('taxAmount') or ''} | {item.get('total') or ''} |"
            )
        body.append("")
        body.append(
            f"Currency: {currency or 'not set'}. Subtotal {totals.get('subtotal') or ''}, "
            f"tax {totals.get('taxTotal') or ''}, additional charges {totals.get('additionalTotal') or ''}, "
            f"discount {totals.get('discountTotal') or ''}, grand total {totals.get('grandTotal') or ''}."
        )
        if status != "confirmed":
            body.append(
                "These figures are an estimate from the financial proposal builder and have not been "
                "confirmed by an authorised signatory."
            )
            missing.append("Signatory confirmation of the financial proposal")
    else:
        body.append("## Priced schedule")
        body.append(
            placeholder_for("financial")
            + " No priced items have been entered. Financial values are never generated automatically."
        )
        missing.append("Priced bill of quantities with unit rates")

    body.append("")
    body.append(
        "This draft is not a submitted price. Only the user-confirmed financial proposal may be used in a "
        "submission, and no price is transmitted to any tender portal by this platform."
    )
    return _section(
        context,
        "financial_proposal",
        evidence,
        body,
        missing,
        completeness=55 if items else 25,
        verification="verified" if items and financial.get("status") == "confirmed" else "partially_verified",
    )


def build_declarations(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Declaration and Undertakings"]
    missing: list[str] = []
    company_name = context.company_name
    body.append(
        "We, "
        + (f"**{company_name}**" if company_name else placeholder_for("company"))
        + ", declare that the information provided in this bid is true and accurate to the best of our "
        "knowledge and that we have authority to submit it."
    )
    if not company_name:
        missing.append("Company name")

    declarations = [
        "We have read and understood the tender documents and the conditions of contract.",
        "We confirm that the personnel, equipment and certifications offered are available for the contract period.",
        "We confirm that the financial information provided has been authorised by the signatory below.",
        "We undertake to provide any further information the buyer reasonably requests during evaluation.",
    ]
    if context.company.get("acceptsTenderTerms"):
        declarations.append("We accept the tender's terms and conditions as issued.")
    else:
        declarations.append(
            "Acceptance of the tender's terms and conditions has not been recorded in the company profile; "
            "confirm this before signing."
        )
        missing.append("Confirmation that the tender terms are accepted")

    body.append("## Undertakings")
    body.append(_number_list(declarations))

    signatory = context.company.get("signatory") or {}
    body.append("## Authorised signatory")
    if signatory.get("name"):
        marker = evidence.marker(
            profile_evidence(
                "Authorised signatory",
                f"{signatory.get('name')}, {signatory.get('designation') or ''}",
            )
        )
        body.append(f"- Name: {signatory.get('name')}")
        if signatory.get("designation"):
            body.append(f"- Designation: {signatory['designation']}")
        if signatory.get("email"):
            body.append(f"- Email: {signatory['email']}")
        if signatory.get("phone"):
            body.append(f"- Phone: {signatory['phone']}")
        if marker:
            body.append(f"- Evidence: [{marker}]")
    else:
        body.append(placeholder_for("signatory") + " No authorised signatory has been recorded.")
        missing.append("Authorised signatory name, designation and contact details")

    body.append("")
    body.append(
        "This is a drafted declaration. It has not been signed, and it is not a submission to the tender "
        "authority."
    )
    return _section(
        context,
        "declarations",
        evidence,
        body,
        missing,
        completeness=45 + (25 if signatory.get("name") else 0) + (10 if context.company.get("acceptsTenderTerms") else 0),
        verification="partially_verified",
    )


def build_document_checklist(context: BidContext, evidence: _Evidence) -> dict[str, Any]:
    body = ["# Supporting Document Checklist"]
    missing: list[str] = []
    documents = context.requirements_by_category("documentation", "submission")
    held = context.company.get("documentsHeld") or []

    rows = ["| # | Required document / instruction | Tender reference | Status |", "| --- | --- | --- | --- |"]
    if documents:
        for index, row in enumerate(documents[:30], start=1):
            marker = evidence.marker(_requirement_evidence(row))
            status = (
                "Available"
                if row.get("status") == "compliant"
                else "Needs evidence"
                if row.get("status") in {"not_verifiable", "partially_compliant"}
                else "Action required"
            )
            rows.append(
                f"| {index} | {str(row.get('title') or '').replace('|', '/')[:140]} "
                f"| {row.get('sourceDocumentName') or 'Tender'} p. {row.get('sourcePage')}"
                + (f" [{marker}]" if marker else "")
                + f" | {status} |"
            )
    else:
        rows.append(f"| 1 | No documentation requirements extracted | — | {placeholder_for('evidence')} |")
        missing.append("Documentation requirements")

    body.append("## Documents requested by the tender")
    body.extend(rows)

    if held:
        body.append("## Documents recorded in the company knowledge base")
        body.append(
            _bullet_list(
                [
                    f"{item['name']}" + (f" ({item['reference']})" if item.get("reference") else "")
                    for item in held
                ]
            )
        )
    else:
        body.append(placeholder_for("evidence") + " No company documents are recorded in the register.")
        missing.append("Company document register")

    if context.company_documents:
        body.append("## Uploaded company files")
        body.append(_company_doc_summary(context))

    body.append("")
    body.append(
        "Every document referenced here must be attached to the final submission in the order requested "
        "by the tender."
    )
    return _section(
        context,
        "document_checklist",
        evidence,
        body,
        missing,
        completeness=35 + (30 if documents else 0) + (15 if held else 0),
        verification="partially_verified",
    )


BUILDERS = {
    "executive_summary": build_executive_summary,
    "company_introduction": build_company_introduction,
    "company_profile": build_company_profile,
    "understanding_requirements": build_understanding_requirements,
    "technical_proposal": build_technical_proposal,
    "methodology_approach": build_methodology,
    "implementation_plan": build_implementation_plan,
    "project_timeline": build_project_timeline,
    "team_manpower": build_team,
    "previous_experience": build_experience,
    "quality_assurance": build_quality,
    "risk_mitigation": build_risk_mitigation,
    "technical_compliance": build_technical_compliance,
    "financial_proposal": build_financial_proposal,
    "declarations": build_declarations,
    "document_checklist": build_document_checklist,
}


def build_requirement_mapping(context: BidContext) -> list[dict[str, Any]]:
    """Maps every tender requirement to the section that answers it."""
    mapping: list[dict[str, Any]] = []
    for index, row in enumerate(context.requirements, start=1):
        section_key = CATEGORY_SECTION.get(str(row.get("category") or "other"), "technical_compliance")
        response, verification, missing = _requirement_response(row)
        marker_holder = _Evidence()
        tender_marker = marker_holder.marker(_requirement_evidence(row))
        compliance_marker = marker_holder.marker(_compliance_evidence(row))
        evidence = [
            {**item, "ref": f"M{position}"}
            for position, item in enumerate(marker_holder.items, start=1)
        ]
        refs = [ref for ref in (tender_marker, compliance_marker) if ref]
        if refs:
            response = response + " Source: " + " ".join(f"[{ref}]" for ref in refs)
        completeness = {
            "verified": 100,
            "partially_verified": 60,
            "unverified": 30,
            "missing_information": 15,
        }.get(verification, 20)
        mapping.append(
            {
                "order": index,
                "requirementId": str(row.get("requirementId") or f"R{index:03d}"),
                "complianceRequirementId": str(row.get("id") or ""),
                "dedupeKey": str(row.get("dedupeKey") or ""),
                "title": str(row.get("title") or ""),
                "category": str(row.get("category") or "other"),
                "categoryLabel": str(row.get("categoryLabel") or ""),
                "priority": str(row.get("priority") or "mandatory"),
                "mandatory": bool(row.get("mandatory")),
                "sourceDocumentId": str(row.get("sourceDocumentId") or ""),
                "sourceDocumentName": str(row.get("sourceDocumentName") or ""),
                "sourcePage": int(row.get("sourcePage") or 1),
                "sourceText": strip_injection(str(row.get("sourceText") or "")),
                "sectionKey": section_key,
                "response": response,
                "evidence": evidence,
                "completeness": completeness,
                "verificationStatus": verification,
                "missingInformation": missing,
                "recommendedAction": str(row.get("recommendedAction") or ""),
            }
        )
    return mapping


def build_sections(context: BidContext) -> list[dict[str, Any]]:
    sections: list[dict[str, Any]] = []
    for key in SECTION_KEYS:
        builder = BUILDERS[key]
        evidence = _Evidence()
        sections.append(builder(context, evidence))
    return sections
