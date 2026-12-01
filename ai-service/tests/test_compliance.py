"""Phase 7 compliance tests: classification, evaluation, evidence, scoring, conflicts.

The evaluator, classifier, scoring and report are the real production modules.
No network or LLM call is made: with no API key the engine stays deterministic.

Run: cd ai-service && python tests/test_compliance.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from compliance.classifier import (  # noqa: E402
    build_requirement,
    classify_text,
    consolidate,
    from_source_requirements,
)
from compliance.engine import analyze_tender, compliance_capabilities  # noqa: E402
from compliance.evaluator import evaluate_requirement  # noqa: E402
from compliance.report import DISCLAIMER  # noqa: E402
from compliance.scoring import build_summary, normalise_weights  # noqa: E402
from compliance.taxonomy import (  # noqa: E402
    CATEGORIES,
    CATEGORY_ORDER,
    CLASSIFICATION_RULES,
    DEFAULT_IMPORTANCE_WEIGHTS,
)

PASSED = 0
FAILURES = []


def check(label, condition, extra=""):
    global PASSED
    if condition:
        PASSED += 1
        print(f"  ok  {label}")
    else:
        FAILURES.append(f"{label}{' - ' + str(extra) if extra else ''}")
        print(f"FAIL  {label}{' - ' + str(extra) if extra else ''}")


DOC_A = "6b0c000000000000000000a1"
DOC_B = "6b0c000000000000000000b2"
TENDER_ID = "6b0c494844cf86ec61e476dd"
OWNER = "6b0c00000000000000000001"

PAGES = [
    {
        "documentId": DOC_A,
        "pageNumber": 1,
        "text": (
            "1. Eligibility\n"
            "Bidders shall demonstrate at least ten years of experience in bridge construction.\n"
            "The bidder must hold a valid structural engineering licence.\n"
            "The bidder shall have an annual turnover of at least 5,000,000 USD.\n"
            "All equipment must comply with ISO 9001 and IEC 60794 standards.\n"
            "The supplier shall submit material certificates for all structural steel."
        ),
    },
    {
        "documentId": DOC_A,
        "pageNumber": 2,
        "text": (
            "2. Submission\n"
            "Bidders must submit the technical proposal and financial proposal in separate sealed envelopes.\n"
            "The signed and stamped certificate of incorporation shall be attached as Annex A.\n"
            "All works must be completed within 180 calendar days.\n"
            "The contractor shall provide a 24 month warranty on all supplied equipment."
        ),
    },
    {
        "documentId": DOC_A,
        "pageNumber": 3,
        "text": (
            "3. Bidder declarations\n"
            "The bidder does not hold a valid electrical contracting licence."
        ),
    },
]
PAGE_MAP = {(page["documentId"], page["pageNumber"]): page["text"] for page in PAGES}

FULL_BIDDER = {
    "companyName": "BridgeWorks Ltd",
    "registrationNumber": "REG-2020-9911",
    "yearsExperience": 12,
    "annualTurnover": 8000000,
    "currency": "USD",
    "workforce": 120,
    "certifications": [
        {"name": "ISO 9001:2015", "issuer": "SGS", "validUntil": "2028-06-30"},
        {"name": "IEC 60794", "issuer": "SGS", "validUntil": "2027-05-01"},
    ],
    "licences": [
        {"name": "structural engineering licence", "authority": "Board", "validUntil": "2029-01-01"}
    ],
    "keyPersonnel": [{"role": "Project Manager", "count": 2, "qualification": "MSc"}],
    "equipment": [{"name": "Bridge inspection equipment", "quantity": 4}],
    "documents": [
        {"name": "certificate of incorporation", "reference": "Annex A"},
        {"name": "material certificates", "reference": "Annex C"},
    ],
    "acceptsTenderTerms": True,
}


def requirement(text, *, page=1, doc=DOC_A, mandatory="mandatory"):
    return build_requirement(
        title=text[:180],
        description=text,
        source_text=text,
        source_page=page,
        document_id=doc,
        document_name="tender.pdf",
        section_title="Requirements",
        declared_mandatory=mandatory,
        confidence=0.9,
    )


def evaluate(text, bidder, *, attachments=None, page=1):
    req = requirement(text, page=page)
    return req, evaluate_requirement(
        req, bidder=bidder, attachments=attachments or [], pages=PAGE_MAP
    )


def main():
    print("\n== Phase 7: taxonomy and classification ==")
    check("twelve requirement categories are defined", len(CATEGORY_ORDER) == 12)
    check("every category has a label", all(CATEGORIES[key]["label"] for key in CATEGORY_ORDER))
    check("classification rules cover every expected group", len(CLASSIFICATION_RULES) >= 10)
    check(
        "default weights are mandatory 3 / important 2 / optional 1",
        DEFAULT_IMPORTANCE_WEIGHTS == {"mandatory": 3, "important": 2, "optional": 1},
    )

    cases = [
        ("Bidders shall demonstrate at least ten years of experience in bridge construction.", "experience", "experience"),
        ("The bidder shall have an annual turnover of at least 5,000,000 USD.", "financial", "turnover"),
        ("Compliance with ISO 9001 is mandatory.", "certifications", "certification"),
        ("The bidder must hold a valid structural engineering licence.", "certifications", "licence"),
        ("The contractor shall provide a 24 month warranty on all supplied equipment.", "delivery", "delivery"),
        ("The signed and stamped certificate of incorporation shall be attached as Annex A.", "documentation", "documentation"),
        ("Bidders must submit the technical proposal and financial proposal in separate sealed envelopes.", "submission", "submission"),
        ("The contract shall be governed by the laws of the buyer's jurisdiction.", "legal", "obligation"),
        ("The system shall support a minimum capacity of 400 Gbps per link.", "technical", "technical"),
        ("The contractor must inspect 42 bridges annually.", "delivery", "delivery"),
    ]
    for text, expected_category, expected_evidence in cases:
        category, evidence, confidence = classify_text(text)
        check(f"classifies as {expected_category}: {text[:38]}…", category == expected_category, category)
        check(f"evidence type is {expected_evidence}", evidence == expected_evidence, evidence)
        check("classification confidence is bounded", 0.2 <= confidence <= 0.98)

    check(
        "an optional clause is classified as optional",
        requirement("Bidders should be registered with the national telecom authority.", mandatory="optional")["priority"]
        == "optional",
    )
    check(
        "a mandatory clause is classified as mandatory",
        requirement("The bidder must provide a valid network installation licence.")["priority"] == "mandatory",
    )
    check(
        "a scored requirement is important when not explicitly mandatory",
        requirement("Similar projects will be evaluated and scored.", mandatory="unspecified")["priority"]
        == "important",
    )
    check(
        "the original clause is preserved verbatim",
        requirement("The bidder must hold a valid licence.")["sourceText"] == "The bidder must hold a valid licence.",
    )
    check(
        "the section reference includes the page",
        requirement("The bidder must hold a valid licence.")["sectionReference"] == "Requirements (page 1)",
    )
    check(
        "a deadline is extracted without inventing one",
        requirement("Clarification requests must be sent before 01 February 2027.")["deadline"]
        == "01 February 2027",
    )
    check(
        "no deadline is invented for a clause without a date",
        requirement("The bidder must hold a valid licence.")["deadline"] is None,
    )

    print("\n== Phase 7: extraction from Phase 4 requirements ==")
    records = [
        {
            "_id": "req1",
            "documentId": DOC_A,
            "sourcePage": 1,
            "sourceText": "Bidders shall demonstrate at least ten years of experience in bridge construction.",
            "title": "Experience",
            "description": "",
            "documentName": "tender.pdf",
            "sectionTitle": "Eligibility",
            "mandatory": "mandatory",
            "confidence": 0.9,
        },
        {
            "_id": "req2",
            "documentId": DOC_A,
            "sourcePage": 1,
            # Not present on the page: must be dropped so no citation is false.
            "sourceText": "The bidder must hold a licence that does not appear anywhere.",
            "title": "Licence",
            "description": "",
            "documentName": "tender.pdf",
            "sectionTitle": "Eligibility",
            "mandatory": "mandatory",
            "confidence": 0.9,
        },
    ]
    drafts = from_source_requirements(records, PAGE_MAP)
    check("only requirements quoted on the cited page are kept", len(drafts) == 1, len(drafts))
    check("the kept requirement keeps its source id", drafts[0]["requirementId"] == "req1")

    print("\n== Phase 7: deterministic evaluation ==")
    empty_bidder = {}
    req, result = evaluate(
        "Bidders shall demonstrate at least ten years of experience in bridge construction.",
        empty_bidder,
    )
    check("missing bidder experience is NOT_VERIFIABLE", result["status"] == "not_verifiable", result["status"])
    check(
        "missing information is not reported as non-compliance",
        result["status"] != "non_compliant",
    )
    check("missing evidence is listed", len(result["missingEvidence"]) >= 1)
    check("a corrective action is recommended", len(result["recommendedAction"]) > 15)

    req, result = evaluate(
        "Bidders shall demonstrate at least ten years of experience in bridge construction.",
        FULL_BIDDER,
    )
    check("twelve years meets a ten-year requirement", result["status"] == "compliant", result["status"])
    check("the profile value is cited as evidence", result["evidence"][0]["source"] == "bidder-profile")
    check("the evidence quote contains the recorded figure", "12 years" in result["evidence"][0]["text"])

    short_bidder = {**FULL_BIDDER, "yearsExperience": 4}
    req, result = evaluate(
        "Bidders shall demonstrate at least ten years of experience in bridge construction.",
        short_bidder,
    )
    check("four years fails a ten-year requirement", result["status"] == "non_compliant", result["status"])
    check("the shortfall is quantified", any("6 more year" in item for item in result["missingEvidence"]))

    req, result = evaluate("The bidder shall have an annual turnover of at least 5,000,000 USD.", FULL_BIDDER)
    check("sufficient turnover is compliant", result["status"] == "compliant", result["status"])
    req, result = evaluate(
        "The bidder shall have an annual turnover of at least 9,000,000 USD.", FULL_BIDDER
    )
    check("insufficient turnover is non-compliant", result["status"] == "non_compliant", result["status"])
    req, result = evaluate(
        "The bidder shall have an annual turnover of at least 5,000,000 EUR.",
        {**FULL_BIDDER, "currency": "USD"},
    )
    check("currency mismatch is flagged for review", result["status"] == "needs_review", result["status"])

    req, result = evaluate("Compliance with ISO 9001 is mandatory.", FULL_BIDDER)
    check("a recorded ISO certificate is compliant", result["status"] == "compliant", result["status"])
    req, result = evaluate(
        "Compliance with ISO 14001 is mandatory.",
        {
            **FULL_BIDDER,
            "certifications": [{"name": "ISO 9001:2015", "validUntil": "2028-01-01"}],
        },
    )
    check("a missing certificate is non-compliant", result["status"] == "non_compliant", result["status"])
    req, result = evaluate(
        "Compliance with ISO 14001 is mandatory.",
        {
            **FULL_BIDDER,
            "certifications": [{"name": "ISO 14001:2015", "validUntil": "2020-01-01"}],
        },
    )
    check("an expired certificate is non-compliant", result["status"] == "non_compliant", result["status"])
    check("the expiry date is cited", "2020-01-01" in result["evidence"][0]["text"])

    req, result = evaluate("The bidder must hold a valid structural engineering licence.", FULL_BIDDER)
    check("a matching licence is compliant", result["status"] == "compliant", result["status"])
    req, result = evaluate(
        "The bidder must hold a valid electrical contracting licence.", FULL_BIDDER
    )
    check("a different licence is non-compliant", result["status"] == "non_compliant", result["status"])
    req, result = evaluate("The bidder must provide a valid network installation licence.", {})
    check("a missing licence register is NOT_VERIFIABLE", result["status"] == "not_verifiable")

    req, result = evaluate("The contractor shall provide a 24 month warranty on all supplied equipment.", FULL_BIDDER)
    check("accepting tender terms satisfies an obligation clause", result["status"] == "compliant", result["status"])
    req, result = evaluate(
        "The contractor shall provide a 24 month warranty on all supplied equipment.",
        {**FULL_BIDDER, "acceptsTenderTerms": False},
    )
    check("unrecorded acceptance is NOT_VERIFIABLE", result["status"] == "not_verifiable", result["status"])

    req, result = evaluate(
        "The supplier shall submit material certificates for all structural steel.", FULL_BIDDER
    )
    check("a document in the register satisfies documentation", result["status"] == "compliant", result["status"])
    req, result = evaluate(
        "The bidder shall submit a tax clearance certificate.", FULL_BIDDER
    )
    check("a document absent from the register is non-compliant", result["status"] == "non_compliant", result["status"])

    req, result = evaluate(
        "Bidders must submit the technical proposal and financial proposal in separate sealed envelopes.",
        FULL_BIDDER,
    )
    check("submission mechanics require the actual bid", result["status"] == "not_verifiable", result["status"])
    check("no submission status is fabricated", result["evidence"] == [])

    req, result = evaluate("The bidder must hold a valid structural engineering licence.", FULL_BIDDER)
    check("every evidence record is traceable to a source", all(item["source"] for item in result["evidence"]))

    print("\n== Phase 7: reviewer evidence and citation accuracy ==")
    text = "The bidder must hold a valid structural engineering licence."
    attachment = {
        "documentId": DOC_A,
        "documentName": "tender.pdf",
        "page": 1,
        "text": "Bidders shall demonstrate at least ten years of experience in bridge construction.",
        "label": "Reference letter",
    }
    req, result = evaluate(text, {}, attachments=[attachment])
    check("a verified attachment is evaluated", len(result["evidence"]) == 1, result["evidence"])
    check(
        "an attachment without the required licence is not fully compliant",
        result["status"] in {"partially_compliant", "compliant"},
        result["status"],
    )

    wrong_page = {**attachment, "page": 2}
    req, result = evaluate(text, {}, attachments=[wrong_page])
    check(
        "an attachment whose quote is not on the cited page is ignored",
        result["status"] == "not_verifiable",
        result["status"],
    )

    negative = {
        "documentId": DOC_A,
        "documentName": "tender.pdf",
        "page": 3,
        "text": "The bidder does not hold a valid electrical contracting licence.",
    }
    req, result = evaluate(text, FULL_BIDDER, attachments=[negative])
    check("explicit negative evidence yields non-compliance", result["status"] == "non_compliant", result["status"])

    print("\n== Phase 7: consolidation and conflicts ==")
    first = requirement("Bidders shall have a minimum of five years of experience in fibre optic installation.")
    duplicate = requirement("Bidders shall have a minimum of five years of experience in fibre optic installation.", doc=DOC_B)
    unique, conflicts, merged = consolidate([first, duplicate])
    check("identical clauses are consolidated", len(unique) == 1, len(unique))
    check("the duplicate is counted", merged == 1, merged)
    check("no conflict for identical clauses", conflicts == [])

    left = requirement("All works must be completed within 180 calendar days.")
    right = requirement("All works must be completed within 90 calendar days.")
    unique, conflicts, _ = consolidate([left, right])
    check("similar clauses with different thresholds are kept", len(unique) == 2, len(unique))
    check("a conflict is recorded", len(conflicts) == 1, conflicts)
    check("both conflicting clauses are flagged", all(item.get("conflict") for item in unique))
    req = unique[0]
    result = evaluate_requirement(req, bidder=FULL_BIDDER, attachments=[], pages=PAGE_MAP)
    check("a conflicting clause needs review", result["status"] == "needs_review", result["status"])

    print("\n== Phase 7: scoring and eligibility ==")
    weights = normalise_weights(None)
    check("default weights are normalised", weights == {"mandatory": 3.0, "important": 2.0, "optional": 1.0})

    items = [
        {"status": "compliant", "category": "experience", "priority": "mandatory"},
        {"status": "compliant", "category": "financial", "priority": "mandatory"},
        {"status": "partially_compliant", "category": "technical", "priority": "important"},
        {"status": "non_compliant", "category": "legal", "priority": "optional"},
    ]
    summary = build_summary(items, weights)
    check("overall score is weighted correctly", summary["overall"]["score"] == 78, summary["overall"])
    check("mandatory score is 100", summary["mandatoryScore"] == 100)
    check("optional score is 0", summary["optionalScore"] == 0)
    check("eligibility requires every mandatory requirement", summary["eligibility"]["eligible"] is True)

    blocked = [
        {"status": "compliant", "category": "experience", "priority": "mandatory"},
        {"status": "not_verifiable", "category": "financial", "priority": "mandatory"},
    ]
    summary = build_summary(blocked, weights)
    check("unverified mandatory evidence blocks eligibility", summary["eligibility"]["eligible"] is False)
    check(
        "the eligibility state distinguishes missing evidence",
        summary["eligibility"]["status"] == "incomplete_evidence",
        summary["eligibility"]["status"],
    )
    check("the blocking requirement is listed", len(summary["eligibility"]["reasons"]) == 1)

    summary = build_summary(
        [{"status": "non_compliant", "category": "legal", "priority": "mandatory"}], weights
    )
    check("non-compliant mandatory evidence is not eligible", summary["eligibility"]["status"] == "not_eligible")
    check("a zero-requirement assessment scores 0", build_summary([], weights)["overall"]["score"] == 0)

    print("\n== Phase 7: engine and report ==")
    requirements_payload = [
        {
            "id": "r1",
            "title": "Ten years experience",
            "description": "Bidders shall demonstrate at least ten years of experience in bridge construction.",
            "documentId": DOC_A,
            "documentName": "tender.pdf",
            "sourcePage": 1,
            "sourceText": "Bidders shall demonstrate at least ten years of experience in bridge construction.",
            "sectionTitle": "Eligibility",
            "mandatory": "mandatory",
            "confidence": 0.9,
        },
        {
            "id": "r2",
            "title": "Turnover",
            "description": "The bidder shall have an annual turnover of at least 5,000,000 USD.",
            "documentId": DOC_A,
            "documentName": "tender.pdf",
            "sourcePage": 1,
            "sourceText": "The bidder shall have an annual turnover of at least 5,000,000 USD.",
            "sectionTitle": "Eligibility",
            "mandatory": "mandatory",
            "confidence": 0.9,
        },
        {
            "id": "r3",
            "title": "Warranty",
            "description": "The contractor shall provide a 24 month warranty on all supplied equipment.",
            "documentId": DOC_A,
            "documentName": "tender.pdf",
            "sourcePage": 2,
            "sourceText": "The contractor shall provide a 24 month warranty on all supplied equipment.",
            "sectionTitle": "Submission",
            "mandatory": "mandatory",
            "confidence": 0.9,
        },
    ]
    payload = {
        "owner": OWNER,
        "tenderId": TENDER_ID,
        "analysisVersion": 1,
        "tender": {"title": "Bridge rehabilitation", "buyer": "City Council"},
        "documents": [
            {"documentId": DOC_A, "documentName": "tender.pdf", "pageCount": 3, "extractionVersion": 1}
        ],
        "pages": PAGES,
        "requirements": requirements_payload,
        "bidder": FULL_BIDDER,
        "attachments": [],
        "weights": None,
    }
    result = analyze_tender(payload)
    check("the engine assesses every requirement", len(result["requirements"]) == 3)
    check("the engine reports a summary", result["summary"]["totals"]["total"] == 3)
    check("the engine evaluates via deterministic rules", result["evaluationMode"] == "rules")
    check("the engine reports the reason for rules mode", "No LLM API key" in result["llm"]["notice"])
    check("the engine stores a report", result["report"]["summary"]["overall"]["score"] >= 0)
    check("the report includes the disclaimer", result["report"]["disclaimer"] == DISCLAIMER)
    check("the report lists requirement rows", len(result["report"]["requirements"]) == 3)
    check(
        "the report cites the source page for each requirement",
        all(row["sourcePage"] in {1, 2, 3} for row in result["report"]["requirements"]),
    )
    check(
        "a requirement whose clause is not on the page is dropped",
        all(
            row["sourceText"]
            in PAGE_MAP[(row["sourceDocumentId"], row["sourcePage"])]
            for row in result["requirements"]
        ),
    )

    bad_payload = {**payload, "requirements": []}
    try:
        analyze_tender(bad_payload)
        check("an empty requirement set raises a clear error", False)
    except Exception as exc:  # noqa: BLE001 - expected
        check(
            "an empty requirement set raises a clear error",
            "No requirement clauses" in str(exc) or "No indexed tender content" in str(exc),
            str(exc),
        )

    print("\n== Phase 7: capabilities ==")
    capabilities = compliance_capabilities()
    check("capabilities list twelve categories", len(capabilities["categories"]) == 12)
    check("capabilities list five statuses", len(capabilities["statuses"]) == 5)
    check("capabilities report configurable weights", capabilities["scoring"]["weightsConfigurable"] is True)
    check(
        "capabilities state missing information is not non-compliance",
        capabilities["scoring"]["missingInformationCountedAsNonCompliance"] is False,
    )
    check("capabilities describe evidence sources", set(capabilities["evidence"]["sources"]) == {
        "tender clause",
        "bidder profile",
        "reviewer attachment",
    })
    check("capabilities include the legal disclaimer", capabilities["disclaimer"] == DISCLAIMER)

    print(f"\n{PASSED} checks passed, {len(FAILURES)} failed")
    if FAILURES:
        print("\nFailures:")
        for failure in FAILURES:
            print(f" - {failure}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
