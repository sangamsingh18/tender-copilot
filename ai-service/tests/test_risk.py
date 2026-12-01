"""Phase 6 risk-assessment tests: taxonomy, detection, scoring, report, validation.

Retrieval is stubbed with fixed, realistic tender passages so the tests are fast
and deterministic; detection, scoring, page resolution, report assembly and LLM
proposal validation are the real production modules.

Run: cd ai-service && python tests/test_risk.py
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import risk.engine as engine_module  # noqa: E402
from risk.detectors import (  # noqa: E402
    PageIndex,
    detect_conflicting_deadlines,
    detect_missing_information,
    detect_rule_findings,
    split_sentences,
)
from risk.engine import RiskAnalysisError, analyze_tender, risk_capabilities  # noqa: E402
from risk.report import DISCLAIMER  # noqa: E402
from risk.risk_llm import validate_findings  # noqa: E402
from risk.scoring import (  # noqa: E402
    build_summary,
    category_score,
    classification_for,
    normalise_weights,
    score_llm_finding,
    severity_for,
)
from risk.taxonomy import CATEGORIES, CATEGORY_QUERIES, RULES  # noqa: E402

PASSED = 0
FAILURES = []


def check(label, condition, extra=""):
    global PASSED
    if condition:
        PASSED += 1
        print(f"  ok  {label}")
    else:
        FAILURES.append(f"{label}{' — ' + str(extra) if extra else ''}")
        print(f"FAIL  {label}{' — ' + str(extra) if extra else ''}")


DOC_A = "6b0c000000000000000000a1"
DOC_B = "6b0c000000000000000000b2"
TENDER_ID = "6b0c494844cf86ec61e476dd"
OWNER = "6b0c00000000000000000001"

PAGE_TEXTS = {
    1: "1. Eligibility Criteria\nBidders must have a minimum of ten years of experience in bridge construction.\nThe bidder must hold a valid network installation licence.",
    2: "2. Financial Requirements\nThe bidder shall provide a bid security of 5,000 USD in the form of a bank guarantee.\nAll equipment must comply with IEC 60794 standards.\nThe bidder shall deliver a complete solution including documentation and training.",
    3: "3. Payment Terms\nPayment shall be made within 90 days of receipt of a valid invoice.\nA 10% retention fee will apply until final acceptance.",
    4: ("" if False else "4. Risk Allocation\nThe supplier shall indemnify the buyer against all claims.\nThe buyer may vary the scope without adjustment to the contract price."),
    5: "5. Termination\nThe buyer may terminate the contract without cause at any time.\nThe contract shall be governed by the laws of the buyer's jurisdiction.",
    6: "6. Penalties\nLiquidated damages of 1.5 percent per week shall apply for late delivery.\nAll works must be completed within 60 calendar days.",
    7: "7. Warranty\nThe contractor shall provide a 24 month warranty on all supplied equipment.",
    8: "8. Deadlines\nThe submission deadline is 15 March 2027 and no late bids will be accepted.",
}

DOC_B_PAGE = "1. Summary\nThe submission deadline is 30 April 2027."


def chunk(chunk_id, document_id, page, text, name):
    return {
        "chunkId": chunk_id,
        "text": text,
        "documentId": document_id,
        "documentName": name,
        "tenderId": TENDER_ID,
        "pageStart": page,
        "pageEnd": page,
        "pages": [page],
        "sectionTitle": text.split("\n")[0][:50] if "\n" in text else "",
        "sectionType": "other",
        "score": 0.9,
    }


CHUNKS = [
    chunk("c1", DOC_A, 1, PAGE_TEXTS[1], "spec-tender.pdf"),
    chunk("c2", DOC_A, 2, PAGE_TEXTS[2], "spec-tender.pdf"),
    chunk("c3", DOC_A, 3, PAGE_TEXTS[3], "spec-tender.pdf"),
    chunk("c4", DOC_A, 4, PAGE_TEXTS[4], "spec-tender.pdf"),
    chunk("c5", DOC_A, 5, PAGE_TEXTS[5], "spec-tender.pdf"),
    chunk("c6", DOC_A, 6, PAGE_TEXTS[6], "spec-tender.pdf"),
    chunk("c7", DOC_A, 7, PAGE_TEXTS[7], "spec-tender.pdf"),
    chunk("c8", DOC_A, 8, PAGE_TEXTS[8], "spec-tender.pdf"),
    chunk("c9", DOC_B, 1, DOC_B_PAGE, "addendum.docx"),
]

PAGES = [
    {"documentId": DOC_A, "pageNumber": number, "text": text}
    for number, text in PAGE_TEXTS.items()
] + [{"documentId": DOC_B, "pageNumber": 1, "text": DOC_B_PAGE}]


def payload(**overrides):
    body = {
        "owner": OWNER,
        "tenderId": TENDER_ID,
        "analysisVersion": 2,
        "tender": {
            "title": "Central Bridge Rehabilitation",
            "referenceNumber": "RFP-2026-088",
            "buyer": "Metro Transit Authority",
            "category": "Construction",
            "estimatedValue": 1_450_000,
            "currency": "USD",
            "submissionDeadline": "2027-03-15",
            "createdAt": "2026-11-20",
        },
        "documents": [
            {"documentId": DOC_A, "documentName": "spec-tender.pdf", "pageCount": 8, "extractionVersion": 1},
            {"documentId": DOC_B, "documentName": "addendum.docx", "pageCount": 1, "extractionVersion": 1},
        ],
        "pages": [dict(page) for page in PAGES],
        "weights": None,
    }
    body.update(overrides)
    return body


ORIGINAL_RETRIEVE = engine_module.retrieve


def fake_retrieve(query, owner, **kwargs):
    return {"results": [dict(item) for item in CHUNKS], "durationMs": 1}


engine_module.retrieve = fake_retrieve


def main():
    print("\n== Phase 6: taxonomy and categories ==")
    check("seven risk categories are defined", len(CATEGORIES) == 7, len(CATEGORIES))
    check("every category has a default weight", all(meta["weight"] > 0 for meta in CATEGORIES.values()))
    check("weights sum to one", abs(sum(meta["weight"] for meta in CATEGORIES.values()) - 1.0) < 0.001)
    check("at least twenty rules exist", len(RULES) >= 20, len(RULES))
    check("every rule maps to a known category", all(rule.category in CATEGORIES for rule in RULES))
    check("every category has retrieval probes", set(CATEGORY_QUERIES) == set(CATEGORIES))
    check("rule keys are unique", len({rule.key for rule in RULES}) == len(RULES))
    check(
        "every rule carries mitigation and impact guidance",
        all(rule.mitigation and rule.impact and rule.why for rule in RULES),
    )

    print("\n== Phase 6: scoring formula ==")
    check("score 0 is low", severity_for(0) == "low")
    check("score 41 is medium", severity_for(41) == "medium")
    check("score 61 is high", severity_for(61) == "high")
    check("score 80 is critical", severity_for(80) == "critical")
    check("0 classifies as Low Risk", classification_for(0) == ("low", "Low Risk"))
    check("25 classifies as Moderate Risk", classification_for(25) == ("moderate", "Moderate Risk"))
    check("45 classifies as Medium Risk", classification_for(45) == ("medium", "Medium Risk"))
    check("70 classifies as High Risk", classification_for(70) == ("high", "High Risk"))
    check("90 classifies as Critical Risk", classification_for(90) == ("critical", "Critical Risk"))
    check(
        "category score is weighted toward the worst finding",
        category_score([{"riskScore": 80}, {"riskScore": 40}]) == 73,
        category_score([{"riskScore": 80}, {"riskScore": 40}]),
    )
    check("an empty category scores zero", category_score([]) == 0)

    weights = normalise_weights({"financial": 0.5, "legal": 0.5, "technical": 5})
    check("weights are clamped to 0-1", weights["technical"] == 1.0, weights["technical"])
    check("weights are rounded", weights["financial"] == 0.5)

    critical_summary = build_summary(
        [
            {
                "category": "legal",
                "severity": "critical",
                "riskScore": 86,
                "title": "Unlimited liability",
            },
            {
                "category": "financial",
                "severity": "medium",
                "riskScore": 50,
                "title": "Retention",
            },
        ],
        normalise_weights(
            {
                "financial": 0.95,
                "legal": 0.05,
                "technical": 0,
                "compliance": 0,
                "timeline": 0,
                "penalty": 0,
                "documentation": 0,
            }
        ),
        analysis_mode="rules",
    )
    check("a critical finding floors the overall score at 61", critical_summary["overall"]["score"] == 61)
    check("the critical override is reported", critical_summary["overall"]["criticalOverride"] is True)
    check(
        "the overall formula is documented",
        "sum(weight" in critical_summary["scoring"]["formula"],
    )
    check("missing information is not counted in the score", critical_summary["scoring"]["missingInformationCounted"] is False)
    check("the scoring report lists thresholds", len(critical_summary["scoring"]["thresholds"]) == 5)

    zero = build_summary([], normalise_weights(None), analysis_mode="rules")
    check("a tender with no findings scores zero", zero["overall"]["score"] == 0)
    check("a tender with no findings is low risk", zero["overall"]["level"] == "low")

    print("\n== Phase 6: clause detection and page accuracy ==")
    page_index = PageIndex(PAGES)
    context = {"estimatedValue": 1_450_000, "currency": "USD", "submissionWindowDays": 115}
    findings, stats = detect_rule_findings(CHUNKS, RULES, context, page_index)
    keys = {finding["ruleKey"] for finding in findings}
    categories = {finding["category"] for finding in findings}

    check("rule detection returns findings", len(findings) >= 12, len(findings))
    check("financial risks are detected", "financial" in categories)
    check("legal risks are detected", "legal" in categories)
    check("technical risks are detected", "technical" in categories)
    check("compliance risks are detected", "compliance" in categories)
    check("timeline risks are detected", "timeline" in categories)
    check("penalty risks are detected", "penalty" in categories)
    check("bid security is detected", "bid_security" in keys)
    check("bank guarantee form is detected", "bid_security_bank_guarantee" in keys)
    check("retention is detected", "retention" in keys)
    check("long payment terms are detected", "payment_delay" in keys)
    check("indemnity is detected", "broad_indemnity" in keys)
    check("termination for convenience is detected", "termination_for_convenience" in keys)
    check("buyer jurisdiction is detected", "buyer_jurisdiction" in keys)
    check("unilateral variation is detected", "unilateral_variation" in keys)
    check("liquidated damages are detected", "liquidated_damages" in keys)
    check("warranty is detected", "warranty_long" in keys)
    check("short completion is detected", "short_completion_period" in keys)
    check("experience threshold is detected from word numbers", "experience_requirement" in keys)
    check("mandatory licence is detected", "mandatory_licence" in keys)
    check("mandatory standards are detected", "mandatory_standard" in keys)
    check("vague scope is detected", "vague_scope" in keys)

    warranty = next(finding for finding in findings if finding["ruleKey"] == "warranty_long")
    check("warranty page is resolved from page text", warranty["sourcePage"] == 7, warranty["sourcePage"])
    check("warranty cites the correct document", warranty["sourceDocumentId"] == DOC_A)
    retention = next(finding for finding in findings if finding["ruleKey"] == "retention")
    check("retention page is resolved", retention["sourcePage"] == 3, retention["sourcePage"])
    check(
        "retention percentage drives the score",
        retention["riskScore"] == 67,
        retention["riskScore"],
    )
    ld = next(finding for finding in findings if finding["ruleKey"] == "liquidated_damages")
    check("liquidated damages score logic applied", ld["riskScore"] == 78, ld["riskScore"])
    check("liquidated damages are high severity", ld["severity"] == "high")
    experience = next(finding for finding in findings if finding["ruleKey"] == "experience_requirement")
    check("ten-year experience scores higher than five", experience["riskScore"] == 62, experience["riskScore"])
    check("every finding quotes source text", all(finding["sourceText"] for finding in findings))
    check(
        "every quoted sentence occurs in the cited page",
        all(
            finding["sourceText"].lower().split(".")[0] in PAGE_TEXTS[finding["sourcePage"]].lower()
            for finding in findings
        ),
    )
    check("every finding has a confidence in range", all(0.3 <= finding["confidence"] <= 0.95 for finding in findings))
    check("every finding has a dedupe key", all(finding["dedupeKey"] for finding in findings))
    check(
        "duplicate rule matches on the same page collapse",
        len(findings) == len({(item["ruleKey"], item["sourceDocumentId"], item["sourcePage"]) for item in findings}),
    )
    check("detection reports scanned sentences", stats["sentencesScanned"] >= 15, stats["sentencesScanned"])

    duplicated = detect_rule_findings(CHUNKS + [dict(CHUNKS[0])], RULES, context, page_index)[0]
    check("repeated chunks do not duplicate findings", len(duplicated) == len(findings))

    thirty_days = [chunk("p30", DOC_A, 3, "Payment shall be made within 30 days of receipt of a valid invoice.", "spec-tender.pdf")]
    thirty_findings, _ = detect_rule_findings(thirty_days, RULES, context, page_index)
    check(
        "a 30-day payment term is not flagged as a delay",
        not any(item["ruleKey"] == "payment_delay" for item in thirty_findings),
    )
    ninety_days = [chunk("p90", DOC_A, 3, "Payment shall be made within 120 days of receipt of a valid invoice.", "spec-tender.pdf")]
    ninety_findings, _ = detect_rule_findings(ninety_days, RULES, context, page_index)
    check(
        "a 120-day payment term is flagged",
        any(item["ruleKey"] == "payment_delay" for item in ninety_findings),
    )

    print("\n== Phase 6: conflicting clauses and missing information ==")
    conflict = detect_conflicting_deadlines(CHUNKS, page_index)
    check("conflicting deadlines are detected", conflict is not None)
    check("the conflict has two evidence sources", conflict and len(conflict["evidence"]) >= 2)
    check("the conflict keeps both pages", conflict and {item["page"] for item in conflict["evidence"]} >= {1, 8})
    check("the conflict is a documentation risk", conflict and conflict["category"] == "documentation")
    check("the conflict quotes both dates", conflict and "2027" in conflict["sourceText"])

    single = detect_conflicting_deadlines([CHUNKS[7]], page_index)
    check("a single deadline is not a conflict", single is None)

    missing = detect_missing_information(PAGES[0]["text"] + PAGES[4]["text"], has_pages=True)
    missing_keys = {item["key"] for item in missing}
    check("missing performance security is reported", "performance_security" in missing_keys)
    check("missing dispute resolution is reported", "dispute_resolution" in missing_keys)
    check("missing payment milestones are reported", "payment_milestones" in missing_keys)
    check("missing information is marked needs_review", all(item["severity"] == "needs_review" for item in missing))
    check("present topics are not reported as missing", "termination" not in missing_keys)
    check("missing checks report a suggestion", all(item["suggestion"] for item in missing))
    check("empty corpus returns no missing items", detect_missing_information("", has_pages=True) == [])

    print("\n== Phase 6: engine end-to-end (rules mode) ==")
    engine_module.get_llm_service = lambda: type(
        "FakeLlm",
        (),
        {
            "describe": lambda self: {"provider": "extractive", "model": "extractive", "configured": False, "fallback": True},
        },
    )()
    result = analyze_tender(payload())
    check("analysis returns an overall score", 0 <= result["overall"]["score"] <= 100)
    check("analysis returns a classification", bool(result["overall"]["levelLabel"]))
    check("analysis reports rules mode", result["analysisMode"] == "rules")
    check("LLM is reported as not used", result["llm"]["used"] is False)
    check("the no-key notice is explicit", "No LLM API key" in result["llm"]["notice"])
    check("analysis echoes the requested version", result["analysisVersion"] == 2)
    check("analysis returns all seven category rows", len(result["categories"]) == 7, len(result["categories"]))
    check("analysis returns risks", result["stats"]["totalRisks"] >= 12, result["stats"]["totalRisks"])
    check("risk counts match severity buckets", result["stats"]["totalRisks"] == sum(
        result["stats"][key] for key in ("critical", "high", "medium", "low")
    ))
    check("analysis counts analysed documents", result["stats"]["documentsAnalysed"] == 2)
    check("analysis reports evidence chunks", result["stats"]["evidenceChunks"] >= 5)
    check("analysis reports retrieval probes", result["stats"]["queriesRun"] >= 10)
    check(
        "risks are sorted by score",
        all(
            result["risks"][index]["riskScore"] >= result["risks"][index + 1]["riskScore"]
            for index in range(len(result["risks"]) - 1)
        ),
    )
    check(
        "no duplicate risk findings are persisted",
        len({risk["dedupeKey"] for risk in result["risks"]}) == len(result["risks"]),
    )
    check(
        "every risk has document, page and evidence",
        all(
            risk["sourceDocumentId"] and risk["sourcePage"] >= 1 and risk["sourceText"]
            for risk in result["risks"]
        ),
    )
    check(
        "every cited page belongs to a provided document",
        all(
            any(
                page["documentId"] == risk["sourceDocumentId"] and page["pageNumber"] == risk["sourcePage"]
                for page in PAGES
            )
            for risk in result["risks"]
        ),
    )
    check("executive summary is generated", len(result["executiveSummary"]) > 80)
    check("executive summary names the score", str(result["overall"]["score"]) in result["executiveSummary"])
    check("high priority concerns are listed", len(result["highPriorityConcerns"]) > 0)
    check("recommended actions are listed", len(result["recommendedActions"]) > 0)
    check("recommended actions are de-duplicated", len({item["action"] for item in result["recommendedActions"]}) == len(result["recommendedActions"]))
    check("missing information is returned separately", len(result["missingInformation"]) > 0)
    check(
        "missing information is excluded from confirmed risk counts",
        result["stats"]["totalRisks"] == len(result["risks"]),
    )
    check("report includes the disclaimer", result["report"]["disclaimer"] == DISCLAIMER)
    check("report includes category sections", len(result["report"]["sections"]) >= 5)
    check("report includes sources", len(result["report"]["sources"]) >= 5)
    check("report includes the tender overview", result["report"]["tender"]["referenceNumber"] == "RFP-2026-088")
    check(
        "report sources are unique per document and page",
        len({(item["documentId"], item["page"]) for item in result["report"]["sources"]})
        == len(result["report"]["sources"]),
    )
    check("the conflict reaches the final report", any(risk["ruleKey"] == "conflicting_deadlines" for risk in result["risks"]))
    check("the report never claims legal advice", "not legal advice" in result["report"]["disclaimer"])

    weights_result = analyze_tender(
        payload(weights={key: (1.0 if key == "penalty" else 0.0) for key in CATEGORIES})
    )
    penalty_row = next(row for row in weights_result["categories"] if row["key"] == "penalty")
    check(
        "custom weights drive the overall score",
        weights_result["overall"]["score"] == penalty_row["score"],
        f"{weights_result['overall']['score']} vs {penalty_row['score']}",
    )

    short = analyze_tender(
        payload(
            tender={
                "title": "Short Window Tender",
                "submissionDeadline": "2026-11-27",
                "createdAt": "2026-11-20",
                "estimatedValue": 100_000,
            }
        )
    )
    check(
        "a short submission window is detected from tender dates",
        any(risk["ruleKey"] == "short_submission_window" for risk in short["risks"]),
    )

    try:
        engine_module.retrieve = lambda query, owner, **kwargs: {"results": [], "durationMs": 1}
        analyze_tender(payload())
        check("empty evidence is rejected", False)
    except RiskAnalysisError as exc:
        check("empty evidence is rejected", "Index at least one" in str(exc))
    finally:
        engine_module.retrieve = fake_retrieve

    print("\n== Phase 6: LLM proposal validation ==")
    source = {
        "chunkId": "c1",
        "documentId": DOC_A,
        "documentName": "spec-tender.pdf",
        "pageStart": 4,
        "pageEnd": 4,
        "sectionTitle": "Risk Allocation",
        "text": "The supplier shall indemnify the buyer against all claims without limit.",
    }
    valid = {
        "title": "Unlimited indemnity",
        "description": "The supplier indemnifies the buyer without any cap on the amount.",
        "category": "legal",
        "severity": "high",
        "confidence": 0.8,
        "sourceIndex": 1,
        "sourceText": "The supplier shall indemnify the buyer against all claims without limit.",
        "whyItMatters": "Uncapped indemnities transfer open-ended risk.",
        "impact": "Unbounded liability.",
        "mitigation": "Negotiate a cap.",
        "reasoning": "Explicit unlimited indemnity.",
    }
    accepted, meta = validate_findings([valid], [source], provider="groq", model="llama")
    check("a grounded LLM finding is accepted", len(accepted) == 1)
    check("accepted LLM finding keeps its page", accepted and accepted[0]["sourcePage"] == 4)
    check("accepted LLM finding is validated metadata", meta["accepted"] == 1 and meta["proposed"] == 1)

    fabricated = dict(valid, sourceText="The supplier accepts unlimited liability for everything.")
    accepted, meta = validate_findings([fabricated], [source], provider="groq", model="llama")
    check("a fabricated quote is rejected", accepted == [])
    check("the rejection is counted", meta["rejected"] == 1)

    invented = dict(valid, description="The supplier indemnifies the buyer for up to 5,000,000 USD.")
    accepted, meta = validate_findings([invented], [source], provider="groq", model="llama")
    check("an invented amount is rejected", accepted == [])

    bad_category = dict(valid, category="market")
    accepted, _ = validate_findings([bad_category], [source], provider="groq", model="llama")
    check("an unknown category is rejected", accepted == [])

    bad_index = dict(valid, sourceIndex=7)
    accepted, _ = validate_findings([bad_index], [source], provider="groq", model="llama")
    check("an out-of-range citation is rejected", accepted == [])

    check("LLM scores stay inside the severity band", 61 <= score_llm_finding("high", 0.9) <= 80)
    check("low-confidence low severity scores lower", score_llm_finding("low", 0.1) < score_llm_finding("high", 0.9))
    check(
        "a duplicate LLM proposal is accepted once",
        len(validate_findings([valid, dict(valid)], [source], provider="groq", model="llama")[0]) == 1,
    )

    print("\n== Phase 6: capabilities ==")
    capabilities = risk_capabilities()
    check("capabilities list seven categories", len(capabilities["categories"]) == 7)
    check("capabilities report the rule count", capabilities["ruleCount"] == len(RULES))
    check("capabilities report configurable weights", capabilities["scoring"]["weightsConfigurable"] is True)
    check("capabilities report the rules fallback", capabilities["llm"]["fallback"] == "deterministic-rules")
    check("capabilities include the disclaimer", capabilities["disclaimer"] == DISCLAIMER)
    check(
        "sentence splitting keeps clause boundaries",
        len(split_sentences("The first clause applies to the supplier. The second clause applies to the buyer; the third applies to both parties.")) == 2,
        split_sentences("The first clause applies to the supplier. The second clause applies to the buyer; the third applies to both parties."),
    )

    engine_module.retrieve = ORIGINAL_RETRIEVE

    print(f"\n{PASSED} checks passed, {len(FAILURES)} failed")
    if FAILURES:
        print("\nFailures:")
        for failure in FAILURES:
            print(f" - {failure}")
        raise SystemExit(1)


if __name__ == "__main__":
    main()
