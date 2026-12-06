"""Core engine chapters: document intelligence, RAG, risk, compliance, bid, auth."""
from __future__ import annotations

from blocks import (bullets, callout, code, figure, h1, h2, h3, lead, numbered, p,
                    pagebreak, sub, table)


def block_6_documents():
    return [
        pagebreak(),
        h1("4", "Document Intelligence Pipeline", key="s4"),
        p("The pipeline is the foundation of everything else. If a page is misread, a section "
          "is misclassified or a requirement is missed, every downstream artefact - citations, "
          "risk findings, compliance verdicts, bid text - inherits the error. The design "
          "therefore optimises for provenance over completeness: it is better to report 380 "
          "confidently located requirements than 900 guessed ones.", style="lead"),
        figure("fig2-pipeline.png",
               "The six-stage ingestion pipeline. Each stage is idempotent per document and "
               "records enough metadata to make its output auditable.", 2),

        h2("4.1", "Ingestion and file-safety checks", key="s4-1"),
        p("Uploads arrive as multipart form data on `POST /api/tenders/:id/documents` (up to "
          "five files, 25 MB each by default). Three independent checks run before a byte is "
          "trusted:"),
        numbered([
            "**Extension allow-list.** Only `.pdf` and `.docx` pass `fileFilter`; a declared "
            "MIME type outside the accepted set is rejected with the offending file named.",
            "**Magic-byte verification.** `detectDocumentType` opens the stored temp file and "
            "reads its header. `%PDF-` identifies a PDF; a ZIP container is only accepted as "
            "DOCX if its central directory actually contains `word/document.xml`; an OLE header "
            "(`d0cf11e0`) is rejected with an explicit message that legacy `.doc` is unsupported.",
            "**Checksum de-duplication.** A SHA-256 checksum is computed and indexed with the "
            "owner. Re-uploading the same file returns a `409`-class duplicate notice carrying "
            "the existing document id instead of creating a second copy.",
        ]),
        p("Files are written to a temp directory first and moved into the storage provider "
          "only after validation, so a rejected upload never leaves debris in the document "
          "store. Storage itself sits behind a provider interface "
          "(`server/src/services/storage/`) with a local implementation today - the switch to "
          "object storage is a single new provider module."),

        table(
            ["Guard", "Value / behaviour", "Location"],
            [
                ["Accepted extensions", "`.pdf`, `.docx`", "`server/src/middleware/upload.js`"],
                ["Maximum file size", "`UPLOAD_MAX_MB`, default 25", "`server/src/config/env.js`"],
                ["Maximum files per request", "`UPLOAD_MAX_FILES`, default 5",
                 "`server/src/middleware/upload.js`"],
                ["Declared MIME allow-list", "PDF, DOCX, octet-stream, zip, msword",
                 "`server/src/middleware/upload.js`"],
                ["Real signature check", "PDF header or DOCX ZIP with `word/document.xml`",
                 "`server/src/utils/file-signature.js`"],
                ["Rejected legacy format", "OLE2 `.doc` with a corrective message",
                 "`server/src/utils/file-signature.js`"],
                ["Duplicate detection", "Per-owner SHA-256 checksum index",
                 "`server/src/models/document.model.js`"],
            ],
            caption="Upload defence checks",
            number=9, widths=[3.6, 5.2, 4.4], first_col_bold=True),

        h2("4.2", "Page-level extraction", key="s4-2"),
        p("`POST /api/documents/extract` on the AI service accepts the stored file path and "
          "configuration, then dispatches on the verified container type. PDF pages are read "
          "with PyMuPDF, which returns text blocks with layout coordinates; DOCX content is "
          "walked with python-docx paragraph by paragraph. Both paths normalise whitespace "
          "and produce the same envelope per page:"),
        code(
            "{\n"
            "  \"pageNumber\": 12,\n"
            "  \"text\": \"3.2 Bid Security ... (verbatim page text) ...\",\n"
            "  \"charCount\": 2841,\n"
            "  \"wordCount\": 421,\n"
            "  \"isScanned\": false,\n"
            "  \"ocrApplied\": false\n"
            "}",
            caption="Extraction envelope returned for each page"),
        p("Full page text is persisted in its own `DocumentPage` collection rather than on the "
          "`Document` record. That decision has two consequences worth calling out: a "
          "600-page tender cannot approach MongoDB's 16 MB BSON ceiling, and the API can page "
          "through content (`GET /api/documents/:id/pages/:pageNumber`) without loading the "
          "whole document into memory. The parent document keeps only aggregate counts and a "
          "short preview."),
        callout("Why extractionVersion exists",
                "Reprocessing writes a new set of pages under an incremented version before the "
                "previous set is removed. A failed retry therefore leaves the last known-good "
                "extraction intact and readable - the difference between a retry and an outage.",
                "note"),

        h2("4.3", "Section classification and table extraction", key="s4-3"),
        p("Tender documents are not uniformly structured, but they follow recognisable "
          "conventions: numbered headings, capitalised titles, and predictable phrase patterns "
          "such as \"Scope of Work\" or \"Eligibility Criteria\". The structure detector "
          "combines three signals - heading font size relative to the body, numbering pattern, "
          "and a keyword lexicon - and assigns each detected span to one of thirteen section "
          "types plus `other`."),
        table(
            ["Section type", "Typical content used downstream"],
            [
                ["`executive_summary`", "Buyer intent, project background, framing for the bid narrative"],
                ["`scope_of_work`", "Deliverables, quantities and boundaries used in the technical proposal"],
                ["`eligibility_criteria`", "Hard gates answered by the compliance matrix"],
                ["`technical_specifications`", "Standards and acceptance conditions for compliance and risk"],
                ["`financial_requirements`", "Bid security, turnover thresholds, pricing structure"],
                ["`submission_requirements`", "Formats, envelopes, copies and portal instructions"],
                ["`important_deadlines`", "Submission deadline and clarification windows"],
                ["`terms_and_conditions`", "Liability, indemnity, termination and governing law"],
                ["`penalty_clauses`", "Liquidated damages, delay penalties and deduction formulae"],
                ["`payment_terms`", "Milestones, retention and invoice windows"],
                ["`warranty_requirements`", "Defect liability and maintenance obligations"],
                ["`evaluation_criteria`", "Scoring model and weightings"],
                ["`annexes`", "Attached forms and schedules"],
                ["`other`", "Captured but unclassified content retained for retrieval"],
            ],
            caption="Thirteen section types plus a catch-all",
            number=10, widths=[3.9, 9.3], first_col_bold=True),
        p("Tables are extracted separately because they carry the numbers that matter: price "
          "schedules, turnover thresholds, manpower counts, penalty percentages. Each table is "
          "stored with its page and a rendered row set, and the rendered rows are indexed as "
          "their own chunk type so that a question about a specific figure retrieves the table "
          "rather than a paragraph about it."),

        h2("4.4", "Requirement mining", key="s4-4"),
        p("Requirements are the atomic unit the compliance engine scores. The miner works on "
          "sentences rather than pages: it splits section text into sentences, keeps those that "
          "express an obligation (modal verbs such as *shall*, *must*, *is required to*), and "
          "discards sentences below a minimum character count to avoid fragment noise."),
        table(
            ["Attribute", "Rule applied", "Purpose"],
            [
                ["`title`", "First clause of the sentence, truncated at 400 characters",
                 "Readable row label in the matrix"],
                ["`description`", "Full obligation sentence, normalised whitespace",
                 "Quotable requirement text"],
                ["`category`", "Keyword-weighted match across 12 categories",
                 "Drives grouping, weights and the bid section it maps to"],
                ["`mandatory`", "`yes` when *shall/must* and submission language appear; "
                 "`no` when *may/should/optional* dominate; otherwise `unspecified`",
                 "Separates hard gates from preferences"],
                ["`sourcePage`", "Page on which the sentence begins",
                 "Citation and reviewer verification"],
                ["`sourceText`", "Verbatim sentence retained (4,000 char cap)",
                 "Evidence for the compliance verdict"],
                ["`confidence`", "0-1 heuristic from lexicon hits and sentence shape",
                 "Flags rows for human review"],
                ["`needsReview`", "True when confidence is below the review threshold",
                 "Feeds the reviewer queue"],
            ],
            caption="Requirement record derived from each obligation sentence",
            number=11, widths=[2.3, 6.5, 4.4], first_col_bold=True),
        p("The extractor is bounded by configuration: `MAX_REQUIREMENTS` (400) caps a single "
          "document, `MIN_REQUIREMENT_CHARS` (30) drops fragments, and `MAX_SECTION_TITLE_CHARS` "
          "(140) keeps headings readable in the UI. Bounds exist because an unbounded miner on "
          "a 900-page framework agreement produces thousands of rows that no reviewer will ever "
          "read."),

        sub("Extraction quality and optional OCR",
            "Every processed document carries a quality block so the user can judge how much to "
          "trust the extraction: text coverage as a percentage, pages with and without text, "
          "scanned pages, OCR-applied pages and total characters. A tender whose annexes are "
          "scans shows low coverage and tells the reviewer to enable OCR rather than silently "
          "producing an incomplete matrix."),
        p("OCR is opt-in (`OCR_ENABLED=true`) and requires the Tesseract binary on the host. "
          "When enabled, pages below `OCR_MIN_TEXT_CHARS` (40 characters) are rendered at 200 "
          "DPI and passed to Tesseract, capped at `OCR_MAX_PAGES` (50) and 60 seconds per page. "
          "The OCR layer is designed to degrade: if the binary or Python bindings are missing, "
          "the pipeline reports `available: false` with a reason and completes normally rather "
          "than failing the document."),
        table(
            ["Quality signal", "Meaning", "Reviewer action"],
            [
                ["`textCoverage`", "Share of pages with usable text",
                 "Below roughly 60% suggests scans or unusual encoding"],
                ["`pagesWithoutText`", "Pages that produced no extractable characters",
                 "Check whether those pages are cover sheets or images"],
                ["`scannedPages`", "Pages flagged image-only",
                 "Enable OCR for annexes, forms and stamped certificates"],
                ["`ocrAppliedPages`", "Pages where OCR text was substituted",
                 "Spot-check figures that OCR commonly confuses"],
                ["`tables`", "Number of extracted tables",
                 "Zero tables in a priced tender is a warning sign"],
                ["`requirementCount`", "Mined obligations",
                 "Very low counts suggest a non-standard document layout"],
            ],
            caption="Extraction quality signals surfaced to the user",
            number=12, widths=[3.0, 5.6, 4.6], first_col_bold=True),
    ]


def block_7_rag():
    return [
        pagebreak(),
        h1("5", "Hybrid RAG and Streaming AI Chat", key="s5"),
        p("Chat is the feature users reach for first, and the one most likely to destroy trust "
          "if it is wrong. A plausible sentence with no source is worse than no answer at all in "
          "a bid context. The retrieval and answering design is therefore conservative by "
          "default: retrieve narrowly, cite precisely, and refuse honestly.", style="lead"),
        figure("fig3-retrieval.png",
               "Hybrid retrieval and the streaming answer path. Vector and lexical candidates "
               "are fused, filtered to the top six chunks, and answered with citations.", 3),

        h2("5.1", "Chunking strategy", key="s5-1"),
        p("Chunks are produced by a section-aware splitter rather than a fixed character window. "
          "The splitter prefers paragraph boundaries, then sentence boundaries, and only falls "
          "back to a hard cut when neither exists. Defaults are 1,000 characters with 150 "
          "characters of overlap - small enough to stay inside every supported embedding model's "
          "window, large enough to keep a clause and its qualifier together."),
        table(
            ["Parameter", "Default", "Reason"],
            [
                ["`CHUNK_SIZE`", "1,000 chars", "Fits every supported embedding model's token window"],
                ["`CHUNK_OVERLAP`", "150 chars", "Preserves clause continuity across a boundary"],
                ["`MIN_CHUNK_CHARS`", "40", "Drops headings and stray fragments"],
                ["`MAX_CHUNKS_PER_DOCUMENT`", "2,000", "Caps index size and embedding cost"],
                ["`MAX_DOCUMENT_CHARS`", "4,000,000", "Upper bound per document with a warning"],
            ],
            caption="Chunking configuration",
            number=13, widths=[4.2, 2.2, 6.8], first_col_bold=True),
        p("Each chunk keeps its provenance as Chroma metadata: `owner`, `tenderId`, "
          "`documentId`, `pageStart`, `pageEnd`, `sectionTitle`, `sectionType`, `chunkType` and "
          "a content hash. That metadata is what makes a clickable citation possible and what "
          "makes tenant isolation enforceable inside the vector query itself."),

        h2("5.2", "Embedding providers", key="s5-2"),
        table(
            ["Provider", "Model", "Key required", "When to use"],
            [
                ["`local` (default)", "Chroma-bundled all-MiniLM-L6-v2 ONNX, 384 dims", "No",
                 "Default deployment: zero cost, no external dependency, works offline"],
                ["`openai`", "Any OpenAI-compatible embedding model", "Yes",
                 "When retrieval quality matters more than cost"],
                ["`hash`", "Deterministic hashed lexical vectors", "No",
                 "Tests and air-gapped environments; validates plumbing, not semantics"],
            ],
            caption="Embedding provider options",
            number=14, widths=[2.4, 5.0, 1.8, 4.0], first_col_bold=True),
        p("Embeddings are computed in batches of 32 with a 45-second timeout and two retries. "
          "`EMBEDDING_ALLOW_FALLBACK` is off by default: silently switching providers mid-index "
          "would produce a collection of vectors from two incompatible spaces, so the failure "
          "is surfaced instead."),

        h2("5.3", "Hybrid retrieval and fusion", key="s5-3"),
        p("Pure vector search fails on tender vocabulary. Bidders ask for \"EMD\", \"PBG\" or "
          "\"liquidated damages\"; the document may say \"earnest money deposit\", "
          "\"performance bank guarantee\" and \"delay penalty\". Conversely, pure keyword search "
          "fails on paraphrase. The retriever runs both and fuses:"),
        numbered([
            "**Candidate generation.** A vector query returns `RAG_TOP_K x "
            "RAG_CANDIDATE_MULTIPLIER` nearest chunks (24 by default) under the owner filter. In "
            "parallel, up to `RAG_LEXICAL_CANDIDATES` (1,500) chunks for the same owner and "
            "tender are scored with Okapi BM25 (`k1 = 1.5`, `b = 0.75`) over a tokenised query "
            "with a curated stop-word list.",
            "**Normalisation.** Both score sets are min-max normalised so they are comparable "
            "despite living on different scales.",
            "**Fusion and cut-off.** `RAG_HYBRID` merges the normalised scores, applies "
            "`RAG_MIN_SCORE` (0.05) to discard weak matches, and keeps the top `RAG_TOP_K` (6).",
            "**Context assembly.** Selected chunks are ordered by page and packed into a "
            "`RAG_MAX_CONTEXT_CHARS` (9,000) budget with their citation labels intact.",
        ]),
        callout("Ordering matters for citation quality",
                "Chunks are re-sorted by page before they enter the prompt. Models attend more "
                "reliably to text that follows the document's own order, and the resulting "
                "citation list reads as a coherent set of references rather than a similarity "
                "ranking.", "info"),

        h2("5.4", "Server-Sent Events streaming contract", key="s5-4"),
        p("Streaming runs through the Node API, not directly from the browser to the AI "
          "service. The API authenticates the request, validates conversation ownership, calls "
          "`/api/rag/answer/stream` with a `TextDecoder` reader, and re-emits events to the "
          "client while accumulating the answer text."),
        code(
            "POST /api/chat/conversations/:id/messages/stream\n"
            "Authorization: Bearer <session-token>\n"
            "Accept: text/event-stream\n"
            "\n"
            "data: {\"type\":\"user-message\",\"message\":{...}}\n"
            "data: {\"type\":\"delta\",\"text\":\"The bid security is \"}\n"
            "data: {\"type\":\"delta\",\"text\":\"2% of the estimated value\"}\n"
            "data: {\"type\":\"done\",\"answer\":\"...\",\"citations\":[...],\n"
            "       \"confidence\":\"high\",\"insufficientEvidence\":false}\n"
            "data: {\"type\":\"persisted\",\"message\":{...},\"conversation\":{...}}",
            caption="Event sequence on the streaming endpoint"),
        table(
            ["Event", "Payload", "Client behaviour"],
            [
                ["`user-message`", "Persisted user message object",
                 "Render the question immediately, before any model latency"],
                ["`delta`", "Incremental text fragment",
                 "Append to the assistant bubble to create the typing effect"],
                ["`done`", "Final answer, citations, confidence, evidence flag",
                 "Replace the streamed bubble with the canonical answer and citation chips"],
                ["`persisted`", "Saved message id, conversation summary",
                 "Update conversation list and message count without a refetch"],
                ["`error`", "Safe, human-readable message",
                 "Stop the stream and offer a retry; details stay in server logs"],
            ],
            caption="SSE event contract",
            number=15, widths=[2.2, 5.6, 5.4], first_col_bold=True),
        p("Headers `Cache-Control: no-cache, no-transform`, `Connection: keep-alive` and "
          "`X-Accel-Buffering: no` are set explicitly. The last one is essential: without it, "
          "a reverse proxy may buffer the stream and the user sees nothing until the answer is "
          "complete, which defeats the purpose. The assistant message is written to MongoDB "
          "only when the stream terminates, so a dropped connection cannot leave a half-written "
          "turn in the conversation history."),

        sub("Citations and refusal behaviour",
            "Each citation carries an index, document name and id, page start and end, section "
          "title and type, the retrieval score and a short excerpt. In the UI a citation is a "
          "link that opens the source document at that page - the answer is never a dead end."),
        p("The refusal path is a first-class outcome. If retrieval returns nothing above the "
          "score floor, the response is marked `insufficientEvidence: true` with `low` "
          "confidence and the model is instructed to state that the uploaded documents do not "
          "contain the answer, rather than to answer from general knowledge. In a bid context "
          "this is not a limitation; it is the correct product behaviour."),
        code(
            "# ai-service/rag/prompt.py (system instruction, abbreviated)\n"
            "Answer ONLY from the numbered context blocks below.\n"
            "- Cite every factual claim with its block number.\n"
            "- If the context does not contain the answer, say so explicitly\n"
            "  and set insufficient_evidence = true.\n"
            "- Never infer a deadline, amount or percentage that is not quoted.",
            caption="Grounded prompt contract"),
    ]


def block_8_risk():
    return [
        pagebreak(),
        h1("6", "Automated Risk Assessment Engine", key="s6"),
        p("Risk assessment answers a different question from compliance: not \"can we bid?\" but "
          "\"what are we accepting if we win?\". The engine reads tender clauses, recognises "
          "conditions with a contractual consequence, and scores them on a 0-100 scale that "
          "aggregates into a weighted overall position.", style="lead"),

        h2("6.1", "Taxonomy and category weighting", key="s6-1"),
        p("Seven categories cover the ways a tender can hurt a delivery organisation. Each has "
          "a fixed weight so that two assessments of the same document are comparable, and so "
          "that a change in the overall score can be attributed to a specific category."),
        table(
            ["Category", "Weight", "What it captures"],
            [
                ["Legal and Contractual", "0.20", "Liability, indemnity, termination, jurisdiction, "
                 "one-sided variation rights"],
                ["Financial", "0.18", "Bid security, guarantees, retention, payment timing, "
                 "advance recovery"],
                ["Compliance and Eligibility", "0.14", "Experience, certification, turnover and "
                 "documentation gates that restrict participation"],
                ["Technical", "0.12", "Vague, unrealistic or incomplete specifications and "
                 "acceptance conditions"],
                ["Timeline and Operational", "0.12", "Submission windows, completion periods, "
                 "operational commitments"],
                ["Penalty and Liability", "0.12", "Liquidated damages, delay penalties, "
                 "deductions, warranty liabilities"],
                ["Documentation", "0.12", "Missing, conflicting or ambiguous instructions"],
            ],
            caption="Risk categories and their fixed weights",
            number=16, widths=[4.3, 1.3, 7.6], first_col_bold=True),
        figure("fig5-risk-model.png",
               "Left: category weights in the weighted overall score. Right: score bands used "
               "for the overall classification label.", 4),

        h2("6.2", "Deterministic rule model", key="s6-2"),
        p("There are 28 rules. Each is a dataclass entry with a stable key, a category, a base "
          "score, a mitigation hint and one or more regular expressions. A rule only produces a "
          "finding when its pattern matches a sentence that was actually retrieved from the "
          "document - nothing is inferred from a keyword's mere presence in the file, and "
          "nothing is inferred from absence except the explicit missing-information checks."),
        table(
            ["Rule key (examples)", "Category", "Base", "Condition matched"],
            [
                ["`bid_security`", "financial", "48", "\"bid security\", \"earnest money\", "
                 "\"EMD\" or \"tender security\" required"],
                ["`bid_security_bank_guarantee`", "financial", "53", "Security must be a bank "
                 "guarantee, not a deposit or insurance bond"],
                ["`retention`", "financial", "55", "A percentage of each payment is retained"],
                ["`uncapped_liability`", "legal", "82", "Liability with no aggregate cap or "
                 "ceiling words"],
                ["`termination_for_convenience`", "legal", "68", "Buyer may terminate without "
                 "cause"],
                ["`liquidated_damages`", "penalty", "66", "Per-day or per-week damages "
                 "expressed as a percentage"],
                ["`short_submission_window`", "timeline", "62", "Deadline inside "
                 "`RISK_SHORT_SUBMISSION_DAYS` (21)"],
                ["`vague_acceptance_criteria`", "technical", "44", "\"to the satisfaction of\" "
                 "with no measurable test"],
            ],
            caption="Representative rules from the 28-rule catalogue",
            number=17, widths=[4.4, 1.8, 1.0, 6.0], first_col_bold=True),
        p("Rules are organised into category probe groups. Rather than one generic retrieval "
          "query, each category issues several focused probes: financial risk searches for bid "
          "security, performance guarantees, retention and payment terms separately, because "
          "tender vocabulary differs sharply between them. Evidence is capped at "
          "`RISK_MAX_EVIDENCE_CHUNKS` (80) per run so a very large tender cannot produce an "
          "unbounded prompt."),

        h2("6.3", "Scoring, classification and LLM enrichment", key="s6-3"),
        p("The score is computed by `ai-service/risk/scoring.py` and is fully explainable. A "
          "rule's base score is adjusted by modifiers extracted from the literal clause text - "
          "percentages, day counts, monetary amounts, and whether a cap is present - and then "
          "clamped. Category scores aggregate their findings; the overall score is the weighted "
          "sum of category scores using the weights above."),
        table(
            ["Overall score", "Classification", "Typical interpretation"],
            [
                ["81 - 100", "Critical Risk", "Material exposure; escalation to bid/no-bid committee required"],
                ["61 - 80", "High Risk", "Significant qualification or pricing adjustment needed"],
                ["41 - 60", "Medium Risk", "Manageable with documented mitigation"],
                ["21 - 40", "Moderate Risk", "Standard commercial posture"],
                ["0 - 20", "Low Risk", "No material contractual concern detected"],
            ],
            caption="Overall classification bands",
            number=18, widths=[2.6, 3.0, 7.6], first_col_bold=True),
        p("The language model is used for enrichment only. It may add findings it spotted that "
          "no rule covers, and it writes the plain-language **why it matters**, **impact** and "
          "**mitigation** text for each finding. It never supplies the number that drives the "
          "overall assessment: every LLM-added finding is scored by the same deterministic "
          "scoring module as a rule-based one. When no provider key is configured, "
          "`RISK_USE_LLM=false` produces a complete, exportable assessment from rules alone."),
        callout("Why this split matters in a bid review",
                "\"The model said this is high risk\" is not a defensible statement in front of "
                "a bid committee. \"Rule 14 matched the indemnity clause on page 38, base score "
                "82 because no aggregate cap was found, classification critical\" is.", "info"),

        sub("Versioning and PDF export",
            "Rerunning an assessment never overwrites the previous one. Each run creates a new "
          "`TenderRiskAssessment` document with an incremented version, and history beyond "
          "`RISK_MAX_VERSIONS` (20) is pruned oldest-first. This gives a reviewer a defensible "
          "timeline: what the risk position looked like before the addendum was uploaded, and "
          "what changed after."),
        table(
            ["Endpoint", "Method", "Purpose"],
            [
                ["`/api/tenders/:id/risk-assessment`", "POST", "Run a new assessment (rate limited)"],
                ["`/api/tenders/:id/risk-assessment`", "GET", "Latest assessment with findings"],
                ["`/api/tenders/:id/risk-assessment/history`", "GET", "Version list with scores"],
                ["`/api/risk-assessments/:id`", "GET", "A specific version"],
                ["`/api/risk-assessments/:id/risks`", "GET", "Paginated findings with filters"],
                ["`/api/risk-assessments/:id/report`", "GET", "Streamed PDF report"],
                ["`/api/risk-assessments/:id/retry`", "POST", "Retry a failed run"],
                ["`/api/risk-assessments/:id/review`", "PATCH", "Record reviewer disposition"],
                ["`/api/risks/:id`", "PATCH", "Update severity or mitigation on one finding"],
            ],
            caption="Risk assessment endpoints",
            number=19, widths=[7.0, 1.6, 4.4], first_col_bold=True),
    ]


def block_9_compliance():
    return [
        pagebreak(),
        h1("7", "Compliance Matrix and Gap Analysis", key="s7"),
        p("Compliance is the gate that decides whether a bid is even admissible. The engine "
          "takes every mined requirement and every piece of bidder evidence, and produces a "
          "matrix row per requirement with one of five explicit statuses and a quoted source "
          "clause. The design principle is asymmetric caution: when evidence is missing the "
          "verdict is *not verifiable*, never *non-compliant*, because the two mean very "
          "different things to a bid manager.", style="lead"),

        h2("7.1", "Requirement taxonomy", key="s7-1"),
        p("Twelve categories group requirements for the matrix and drive two downstream "
          "behaviours: the importance weight applied during scoring, and the bid section that "
          "will eventually carry the written response."),
        table(
            ["Category", "Group", "Maps to bid section", "Scored by"],
            [
                ["`technical`", "Technical", "Technical proposal", "Specs, standards, acceptance"],
                ["`financial`", "Financial", "Financial proposal", "Bid security, turnover, pricing"],
                ["`legal`", "Legal", "Declarations", "Law, liability, confidentiality"],
                ["`company_eligibility`", "Eligibility", "Company profile", "Entity, registration, tax"],
                ["`experience`", "Eligibility", "Previous experience", "Years, similar contracts"],
                ["`certifications`", "Eligibility", "Technical compliance", "ISO and product certificates"],
                ["`manpower`", "Operational", "Team and manpower", "Key personnel, staffing"],
                ["`equipment`", "Operational", "Methodology", "Plant, machinery, facilities"],
                ["`documentation`", "Documentation", "Document checklist", "Annexes and forms"],
                ["`submission`", "Documentation", "Document checklist", "Format, envelopes, deadline"],
                ["`delivery`", "Operational", "Implementation plan", "Completion, warranty, maintenance"],
                ["`other`", "Other", "Technical compliance", "Residual mandatory conditions"],
            ],
            caption="Twelve compliance categories and their bid mapping",
            number=20, widths=[3.3, 2.4, 3.9, 3.6], first_col_bold=True),

        h2("7.2", "Evaluation statuses", key="s7-2"),
        p("The evaluator does not treat the presence of a keyword in the tender as proof of "
          "anything, and it does not treat a missing bidder field as a failure. It compares what "
          "the requirement asks for against what the company profile and attached evidence "
          "actually state."),
        table(
            ["Status", "Label", "Weight", "Blocks eligibility", "Meaning"],
            [
                ["`compliant`", "Compliant", "1.00", "No",
                 "Evidence explicitly satisfies the requirement, with values that meet thresholds"],
                ["`partially_compliant`", "Partially compliant", "0.50", "No",
                 "Evidence exists but falls short of a stated threshold or covers only part of scope"],
                ["`non_compliant`", "Non-compliant", "0.00", "Yes",
                 "Evidence explicitly contradicts or fails the requirement"],
                ["`not_verifiable`", "Not verifiable", "0.00", "Yes",
                 "No bidder evidence on record; the requirement cannot be assessed"],
                ["`needs_review`", "Needs review", "0.00", "Yes",
                 "Ambiguous requirement or conflicting evidence requiring a human decision"],
            ],
            caption="The five compliance statuses",
            number=21, widths=[2.6, 2.4, 1.3, 1.7, 5.0], first_col_bold=True),
        p("Two further design points are worth stating explicitly. First, `needs_review` is "
          "assigned when the evaluator detects contradictory signals - a certificate present but "
          "expired, or a turnover figure stated two different ways - rather than picking one "
          "silently. Second, expiry is checked against the current date, so a valid-looking ISO "
          "certificate with a past validity date becomes `non_compliant` with the date quoted."),

        h2("7.3", "The three compliance scores", key="s7-3"),
        p("Conflating compliance and eligibility is a common and dangerous simplification. A "
          "bidder can be 85% compliant overall and still ineligible because one mandatory gate "
          "is unverified. The engine therefore reports three figures that are never merged."),
        table(
            ["Figure", "Definition", "Use"],
            [
                ["Overall compliance", "Weighted share of all requirements satisfied, using "
                 "importance weights (mandatory 3, important 2, optional 1) and status values",
                 "Progress tracking and bid quality trend"],
                ["Mandatory compliance", "Weighted share of mandatory requirements satisfied only",
                 "Answers \"are we going to be admitted?\""],
                ["Eligibility readiness", "Eligible only when every mandatory requirement is "
                 "fully compliant; `not_verifiable` and `needs_review` both block",
                 "Binary go/no-go signal for the bid manager"],
            ],
            caption="Three separate compliance figures",
            number=22, widths=[3.0, 7.4, 3.2], first_col_bold=True),
        callout("Why needs_review blocks eligibility",
                "An unverified mandatory requirement is not a pass. Treating it as one would "
                "allow a bid to be submitted with an unproven gate, which is exactly the silent "
                "disqualification the platform exists to prevent. Blocking is the honest "
                "default; the reviewer unblocks it by supplying evidence.", "warn"),

        h2("7.4", "Evidence quoting and reviewer workflow", key="s7-4"),
        p("Every matrix row carries the tender clause verbatim, the page it came from, the "
          "bidder evidence that was compared against it, a confidence value and an explanation. "
          "The reviewer can accept, override or annotate any row; overrides are recorded with "
          "the actor and timestamp so the matrix has an audit trail."),
        table(
            ["Endpoint", "Method", "Purpose"],
            [
                ["`/api/tenders/:id/compliance-assessment`", "POST", "Run an assessment"],
                ["`/api/tenders/:id/compliance-assessment`", "GET", "Latest matrix"],
                ["`/api/tenders/:id/compliance-assessment/history`", "GET", "Version history"],
                ["`/api/tenders/:id/bidder-profile`", "GET / PUT", "Read or update bidder evidence"],
                ["`/api/compliance-assessments/:id/matrix`", "GET", "Grouped matrix by category"],
                ["`/api/compliance-assessments/:id/requirements`", "GET", "Paginated rows with "
                 "status filters"],
                ["`/api/compliance-assessments/:id/report`", "GET", "PDF export"],
                ["`/api/compliance-assessments/:id/reassess`", "POST", "Re-evaluate after new evidence"],
                ["`/api/compliance-requirements/:id`", "PATCH", "Reviewer override with note"],
            ],
            caption="Compliance endpoints",
            number=23, widths=[7.4, 1.6, 4.0], first_col_bold=True),
    ]


def block_10_bid():
    return [
        pagebreak(),
        h1("8", "Company Knowledge and Bid Generation", key="s8"),
        p("Bid generation is where the platform stops analysing and starts producing. The "
          "distinction that governs the entire design is between **generation** and "
          "**invention**. The system may rephrase, structure and argue; it may not assert a "
          "capability, a number or a certification that is not present in the evidence it was "
          "given.", style="lead"),

        h2("8.1", "Company knowledge base", key="s8-1"),
        p("A company profile is the bidder's own structured record: legal identity, "
          "registrations and tax identifiers, year established, turnover, certifications with "
          "validity dates, licences, key personnel, equipment and past projects. Capability "
          "documents - certificates, completion letters, audited statements - are uploaded "
          "against the profile and processed by the same extraction pipeline used for tenders, "
          "so they become citable evidence rather than opaque attachments."),
        bullets([
            "`CompanyProfile` stores identity, financial and capability fields plus structured "
            "rows for certifications, licences, personnel, equipment and projects.",
            "`BidderProfile` is the per-tender view used by compliance: it can diverge from the "
            "master profile when a specific tender needs a specific legal entity or consortium "
            "partner.",
            "Company documents are separated by `scope: 'company'`, which keeps them out of "
            "tender-scoped retrieval while making them available to compliance and bid engines.",
        ]),

        h2("8.2", "The sixteen bid sections", key="s8-2"),
        p("The generated proposal follows the structure a public-sector evaluator expects, in "
          "the order they expect it. Each section is generated from a defined evidence set, not "
          "from a generic template prompt."),
        table(
            ["#", "Section", "Group", "Primary grounding"],
            [
                ["1", "Executive Summary", "Introduction", "Tender scope, compliance readiness"],
                ["2", "Company Introduction", "Introduction", "Company profile identity"],
                ["3", "Company Profile", "Introduction", "Registrations, turnover, certifications"],
                ["4", "Understanding of Tender Requirements", "Technical", "Mined requirements by category"],
                ["5", "Technical Proposal", "Technical", "Technical specifications and compliance rows"],
                ["6", "Methodology and Approach", "Technical", "Scope of work, equipment"],
                ["7", "Project Implementation Plan", "Technical", "Delivery requirements, milestones"],
                ["8", "Project Timeline", "Technical", "Important deadlines, completion periods"],
                ["9", "Team and Manpower Details", "Technical", "Personnel rows from the profile"],
                ["10", "Previous Project Experience", "Experience", "Past projects and completion evidence"],
                ["11", "Quality Assurance Plan", "Technical", "Certifications, acceptance conditions"],
                ["12", "Risk Mitigation Plan", "Technical", "Risk findings and mitigations"],
                ["13", "Technical Compliance Response", "Compliance", "Compliance matrix rows"],
                ["14", "Financial Proposal Draft", "Commercial", "Bidder profile plus tender financial terms"],
                ["15", "Declaration and Undertakings", "Compliance", "Legal requirements, signatory data"],
                ["16", "Supporting Document Checklist", "Compliance", "Documentation requirements"],
            ],
            caption="The sixteen generated bid sections",
            number=24, widths=[0.8, 5.2, 2.2, 5.2], first_col_bold=True),

        h2("8.3", "Evidence grounding and verification", key="s8-3"),
        p("Generation is a three-step pipeline with a verification gate between the model and "
          "the database:"),
        numbered([
            "**Evidence assembly.** The engine collects the tender requirements mapped to the "
            "section, the compliance verdicts for those requirements, the relevant company "
            "profile fields and the top-ranked capability-document chunks "
            "(`BID_EVIDENCE_TOP_K`, default 6).",
            "**Drafting.** The deterministic generator writes a complete, grounded draft for "
            "every section first. This is the floor, not a fallback: it always produces "
            "exportable text.",
            "**LLM polish and verification.** When `BID_USE_LLM` is enabled, the model is "
            "invited to improve fluency for up to `BID_LLM_MAX_SECTIONS` (8) sections. Each "
            "returned paragraph is then checked against the evidence. Text that introduces a "
            "fact not present in the sources is rejected and the deterministic draft is kept.",
        ]),
        p("Where information is genuinely absent the generator does not paraphrase around it. "
          "It emits a typed placeholder from a fixed vocabulary - `[COMPANY INFORMATION "
          "REQUIRED]`, `[FINANCIAL DATA REQUIRED]`, `[SUPPORTING CERTIFICATE REQUIRED]`, "
          "`[PROJECT EXPERIENCE REQUIRED]`, `[PERSONNEL DETAILS REQUIRED]`, and four others. "
          "Placeholders are collected into a `missingInformation` list that becomes the "
          "pre-submission action list."),
        table(
            ["Verification state", "Meaning"],
            [
                ["`verified`", "Every claim in the section traces to tender or company evidence"],
                ["`partially_verified`", "Some claims are grounded; others depend on reviewer input"],
                ["`unverified`", "No supporting evidence located; review required before export"],
                ["`missing_information`", "At least one typed placeholder remains in the text"],
            ],
            caption="Section verification states",
            number=25, widths=[3.4, 9.8], first_col_bold=True),
        callout("Grounding is enforced, not requested",
                "The prompt asks the model to stay grounded, but the product does not depend on "
                "it having obeyed. Verification happens after generation, in code, against the "
                "same evidence the model was given. A model that ignores its instructions "
                "produces a rejected section, not an incorrect bid.", "info"),

        sub("Review, versioning and export",
            "A generated bid is a draft that must pass through human approval. Sections are "
          "individually editable, and every edit is recorded with the editor, timestamp and an "
          "incrementing edit count while the generated text is preserved alongside it so the "
          "original can be restored or compared."),
        table(
            ["Status", "Reached by", "Meaning"],
            [
                ["`draft`", "Generation created", "Sections exist but have not been reviewed"],
                ["`generating`", "Async run in progress", "Progress percentage is polled"],
                ["`generated`", "All sections produced", "Ready for section-by-section review"],
                ["`needs_information`", "Placeholders remain", "Reviewer must supply missing data"],
                ["`under_review`", "Reviewer opened the workflow", "Edits and comments in progress"],
                ["`approved`", "Reviewer approved every section", "Locked for internal consistency"],
                ["`ready_for_export`", "Approved and exported at least once", "Submission-ready artefact"],
                ["`generation_failed`", "Run failed", "Retry endpoint available with attempt count"],
                ["`rejected`", "Reviewer rejected", "Draft archived; regenerate or restore"],
            ],
            caption="Bid lifecycle states",
            number=26, widths=[3.2, 4.4, 5.6], first_col_bold=True),
        p("Versions are snapshots rather than diffs: each generation, regeneration or restore "
          "writes a `BidVersion` containing the full section set, the financial proposal, the "
          "summary and readiness figures, and the company snapshot used at the time. That makes "
          "`GET /api/bid-generations/:id/compare` a genuine comparison of two complete states, "
          "and `POST /api/bid-generations/:id/restore` an exact rollback."),
        table(
            ["Capability", "Endpoint"],
            [
                ["Generate a bid for a tender", "`POST /api/tenders/:id/bid-generation`"],
                ["Poll generation progress", "`GET /api/bid-generations/:id/progress`"],
                ["Edit a section", "`PATCH /api/bid-sections/:id`"],
                ["Regenerate one section", "`POST /api/bid-sections/:id/regenerate`"],
                ["Approve or reject a section", "`PATCH /api/bid-sections/:id/review`"],
                ["Build the financial proposal", "`PUT /api/bid-generations/:id/financial-proposal`"],
                ["Version history and comparison", "`GET /api/bid-generations/:id/history`, "
                 "`/compare`"],
                ["Restore a prior version", "`POST /api/bid-generations/:id/restore`"],
                ["Export the proposal to PDF", "`GET /api/bid-generations/:id/export`"],
            ],
            caption="Bid workflow capabilities",
            number=27, widths=[5.6, 7.6], first_col_bold=True),
    ]


def block_11_auth():
    return [
        pagebreak(),
        h1("9", "Authentication, RBAC and the Admin Console", key="s9"),
        p("Authentication was implemented locally rather than delegated, so that the project "
          "demonstrates credential handling from first principles: salt generation, key "
          "derivation, constant-time comparison, signed session tokens and role propagation.",
          style="lead"),

        h2("9.1", "Local credential storage", key="s9-1"),
        p("Passwords are hashed with Node's built-in `crypto.scryptSync` using a 16-byte random "
          "salt and a 64-byte derived key, stored in a self-describing format "
          "`scrypt$<salt>$<digest>`. Verification re-derives the key with the stored salt and "
          "compares using `crypto.timingSafeEqual`, so a wrong password costs the same time "
          "regardless of how wrong it is."),
        code(
            "// server/src/services/local-auth.service.js\n"
            "export function hashPassword(password) {\n"
            "  const salt = crypto.randomBytes(16).toString('hex');\n"
            "  const derived = crypto.scryptSync(password, salt, 64).toString('hex');\n"
            "  return `scrypt$${salt}$${derived}`;\n"
            "}\n"
            "\n"
            "export function verifyPassword(password, stored) {\n"
            "  const [scheme, salt, digest] = stored.split('$');\n"
            "  const expected = Buffer.from(digest, 'hex');\n"
            "  const actual = crypto.scryptSync(password, salt, expected.length);\n"
            "  return expected.length === actual.length &&\n"
            "         crypto.timingSafeEqual(expected, actual);\n"
            "}",
            caption="Password hashing and constant-time verification"),
        p("The `passwordHash` field is declared with `select: false`, so it is never returned by "
          "an ordinary query. It is loaded only by the login path, which explicitly asks for it. "
          "This defends against the most common leak in hand-rolled authentication: an API "
          "response that serialises the user document wholesale."),
        table(
            ["Control", "Implementation"],
            [
                ["Key derivation", "scrypt, 16-byte salt, 64-byte digest, per-user salt"],
                ["Comparison", "`crypto.timingSafeEqual` on equal-length buffers"],
                ["Field exposure", "`select: false` on `passwordHash`; public JSON projection"],
                ["Password policy", "Minimum 8 characters enforced at the service boundary"],
                ["Account states", "`active` and `disabled`; disabled accounts get `403` on any request"],
                ["Bootstrap admin", "`ADMIN_EMAILS` promotes matching addresses on register and login"],
                ["Login throttling", "Per IP and per email attempt counter with `429` after the limit"],
            ],
            caption="Credential-handling controls",
            number=28, widths=[3.6, 9.6], first_col_bold=True),

        h2("9.2", "Session token design", key="s9-2"),
        p("Sessions are self-contained HMAC tokens rather than server-side sessions, which keeps "
          "the API stateless across restarts - important on a platform where a free-tier "
          "instance may be replaced at any time."),
        code(
            "payload = { sub: userId, email, name, iat, exp: iat + 7 days }\n"
            "unsigned = \"v1.\" + base64url(JSON(payload))\n"
            "token    = unsigned + \".\" + base64url(HMAC-SHA256(unsigned, AUTH_SESSION_SECRET))",
            caption="Session token structure"),
        p("Verification re-computes the signature and compares it with `timingSafeEqual` before "
          "parsing the payload, then rejects expired tokens. Because the payload contains only "
          "the subject and identity claims, the middleware resolves the user from MongoDB on "
          "every request - so a disabled account or a revoked admin role takes effect "
          "immediately rather than at token expiry."),

        h2("9.3", "Roles, throttling and audit trail", key="s9-3"),
        p("Two roles exist. `user` owns tenders and everything derived from them. `admin` adds "
          "cross-tenant visibility and platform configuration, and reaches it only through "
          "`/api/admin/*` routes guarded by `requireAuth` followed by `requireAdmin`."),
        table(
            ["Capability", "user", "admin"],
            [
                ["Create and manage own tenders, documents, chats", "Yes", "Yes"],
                ["Run risk, compliance and bid generation on own tenders", "Yes", "Yes"],
                ["Read another user's tender", "No", "Yes (monitoring view)"],
                ["List users, change role, disable account", "No", "Yes"],
                ["Read platform-wide activity log", "No", "Yes"],
                ["Adjust risk and compliance category weights", "No", "Yes"],
                ["Trigger AI service diagnostics", "No", "Yes"],
            ],
            caption="Role capability matrix",
            number=29, widths=[8.6, 2.2, 2.4], first_col_bold=True),
        p("Every mutating operation writes an `ActivityLog` entry with actor, action, entity "
          "type and id, a human-readable description, IP address and user agent. The admin "
          "console surfaces this as a filterable audit stream, and the per-user dashboard shows "
          "the same actor's recent activity - the same data, two audiences."),
        table(
            ["Admin area", "What it exposes"],
            [
                ["Overview (`/admin`)", "User growth, tender volume by status, document totals, "
                 "AI provider health, risk/compliance/bid aggregates"],
                ["User management", "Search, role change, enable/disable, last-login recency"],
                ["Tender monitoring", "All tenders with owner, document counts and processing state"],
                ["Activity logs", "Filterable audit stream with actor and entity filters"],
                ["Configuration", "Risk config (`/admin/risk-config`) and compliance config "
                 "(`/admin/compliance-config`) weight editing"],
            ],
            caption="Admin console surface",
            number=30, widths=[3.6, 9.6], first_col_bold=True),
    ]
