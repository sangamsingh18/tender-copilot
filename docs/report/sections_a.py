"""Front matter, executive summary, architecture and technology stack."""
from __future__ import annotations

from blocks import (bullets, callout, code, figure, h1, h2, h3, lead, numbered, p,
                    pagebreak, sub, table, toc)

GH = "https://github.com/sangamsingh18/tender-copilot"
APP = "https://tender-copilot-woad.vercel.app"
ADMIN = "https://tender-copilot-woad.vercel.app/admin"
API = "https://tender-copilot-api-21uz.onrender.com"
HEALTH = "https://tender-copilot-api-21uz.onrender.com/api/health"
AIH = "https://tender-copilot-ai.onrender.com/health"


def block_1_frontmatter():
    return [
        h1("", "Document Control", key="doc-control"),
        p("This report documents the design, implementation, verification and cloud "
          "deployment of the AI Tender & Bid Management Copilot, delivered as the first "
          "industry-level software engineering project of the internship programme at "
          "RICOZ INNOVATION. Every quantitative statement in the report is traceable to "
          "the repository: collection counts, rate limits, scoring weights and endpoint "
          "paths were read from source rather than estimated.", style="lead"),

        table(
            ["Field", "Detail"],
            [
                ["Document title", "Project Documentation & Internship Report"],
                ["Project", "AI Tender & Bid Management Copilot"],
                ["Organisation", "RICOZ INNOVATION - Software Engineering Internship"],
                ["Project type", "Industry project 1 of the internship programme"],
                ["Engineering scope", "System design, full-stack implementation, AI service "
                 "integration, testing and production cloud deployment"],
                ["Primary artefacts", "React 19 SPA, Node.js 20 / Express 5 API, Python 3.11 "
                 "FastAPI AI microservice, MongoDB Atlas data layer"],
                ["Repository", f"[{GH}]({GH})"],
                ["Document status", "Final - submitted for university evaluation and company review"],
                ["Prepared", "December 2026"],
                ["Classification", "Internal - portfolio and academic submission"],
            ],
            caption="Document identification and ownership",
            number=1, widths=[3.4, 9.2], first_col_bold=True),

        table(
            ["Revision", "Date", "Author", "Summary of change"],
            [
                ["0.1", "Week 2", "Intern", "Architecture sketch and repository skeleton"],
                ["0.4", "Week 5", "Intern", "Document intelligence pipeline and extraction schema"],
                ["0.7", "Week 9", "Intern", "Hybrid RAG, SSE streaming and citation model"],
                ["0.9", "Week 12", "Intern", "Risk, compliance and bid generation engines"],
                ["1.0", "Week 14", "Intern / Reviewer", "Production deployment, verification passes and "
                 "this report"],
            ],
            caption="Revision history of the deliverable",
            number=2, widths=[1.5, 1.8, 2.6, 7.0], first_col_bold=True),

        callout("How to read this report",
                "Sections 1 to 3 establish the business problem and the architecture. Sections 4 "
                "to 9 document each functional engine against the code that implements it. "
                "Sections 10 to 13 cover security, data, the API surface and deployment. "
                "Sections 14 and 15 present verification evidence and the internship outcomes. "
                "All external links are live hyperlinks and were verified at submission time.", "note"),

        pagebreak(),
        h1("", "Table of Contents", key="toc"),
        p("Page numbers refer to this PDF. The Word edition carries the same numbering through "
          "live `PAGEREF` fields that resolve when the file is opened.", style="body"),
        toc(TOC_ENTRIES),
    ]


TOC_ENTRIES = [
    (0, "", "Document Control", "doc-control"),
    (0, "", "Table of Contents", "toc"),
    (0, "", "Executive Summary", "exec-summary"),
    (0, "1", "Introduction and Business Context", "s1"),
    (1, "1.1", "The tender problem in enterprise procurement", "s1-1"),
    (1, "1.2", "Problem statement", "s1-2"),
    (1, "1.3", "Objectives and success criteria", "s1-3"),
    (1, "1.4", "Scope of the engagement", "s1-4"),
    (0, "2", "System Architecture", "s2"),
    (1, "2.1", "Architectural drivers", "s2-1"),
    (1, "2.2", "The three-tier decoupled topology", "s2-2"),
    (1, "2.3", "Request lifecycle across tiers", "s2-3"),
    (1, "2.4", "The security boundary", "s2-4"),
    (1, "2.5", "Design trade-offs and rejected alternatives", "s2-5"),
    (0, "3", "Technology Stack and Justification", "s3"),
    (1, "3.1", "Stack inventory", "s3-1"),
    (1, "3.2", "Version pinning and upgrade policy", "s3-2"),
    (0, "4", "Document Intelligence Pipeline", "s4"),
    (1, "4.1", "Ingestion and file-safety checks", "s4-1"),
    (1, "4.2", "Page-level extraction", "s4-2"),
    (1, "4.3", "Section classification and table extraction", "s4-3"),
    (1, "4.4", "Requirement mining", "s4-4"),
    (1, "4.5", "Extraction quality and optional OCR", "s4-5"),
    (0, "5", "Hybrid RAG and Streaming AI Chat", "s5"),
    (1, "5.1", "Chunking strategy", "s5-1"),
    (1, "5.2", "Embedding providers", "s5-2"),
    (1, "5.3", "Hybrid retrieval and fusion", "s5-3"),
    (1, "5.4", "Server-Sent Events streaming contract", "s5-4"),
    (1, "5.5", "Citations and refusal behaviour", "s5-5"),
    (0, "6", "Automated Risk Assessment Engine", "s6"),
    (1, "6.1", "Taxonomy and category weighting", "s6-1"),
    (1, "6.2", "Deterministic rule model", "s6-2"),
    (1, "6.3", "Scoring, classification and LLM enrichment", "s6-3"),
    (1, "6.4", "Versioning and PDF export", "s6-4"),
    (0, "7", "Compliance Matrix and Gap Analysis", "s7"),
    (1, "7.1", "Requirement taxonomy", "s7-1"),
    (1, "7.2", "Evaluation statuses", "s7-2"),
    (1, "7.3", "The three compliance scores", "s7-3"),
    (1, "7.4", "Evidence quoting and reviewer workflow", "s7-4"),
    (0, "8", "Company Knowledge and Bid Generation", "s8"),
    (1, "8.1", "Company knowledge base", "s8-1"),
    (1, "8.2", "The sixteen bid sections", "s8-2"),
    (1, "8.3", "Evidence grounding and verification", "s8-3"),
    (1, "8.4", "Review, versioning and export", "s8-4"),
    (0, "9", "Authentication, RBAC and the Admin Console", "s9"),
    (1, "9.1", "Local credential storage", "s9-1"),
    (1, "9.2", "Session token design", "s9-2"),
    (1, "9.3", "Roles, throttling and audit trail", "s9-3"),
    (0, "10", "Database and Security Model", "s10"),
    (1, "10.1", "Collection map and ownership keys", "s10-1"),
    (1, "10.2", "Indexing and data lifecycle", "s10-2"),
    (1, "10.3", "Security control matrix", "s10-3"),
    (1, "10.4", "Secrets and configuration management", "s10-4"),
    (0, "11", "API Reference", "s11"),
    (1, "11.1", "Conventions", "s11-1"),
    (1, "11.2", "Authentication and health", "s11-2"),
    (1, "11.3", "Tenders and documents", "s11-3"),
    (1, "11.4", "Chat, risk, compliance and bid endpoints", "s11-4"),
    (1, "11.5", "Dashboard, admin and internal AI routes", "s11-5"),
    (1, "11.6", "Error model", "s11-6"),
    (0, "12", "Deployment Architecture", "s12"),
    (1, "12.1", "Cloud topology", "s12-1"),
    (1, "12.2", "Container and blueprint configuration", "s12-2"),
    (1, "12.3", "Environment variables", "s12-3"),
    (1, "12.4", "Release process and operational runbook", "s12-4"),
    (0, "13", "Testing and Verification", "s13"),
    (1, "13.1", "Test strategy and coverage", "s13-1"),
    (1, "13.2", "Service-level suites", "s13-2"),
    (1, "13.3", "End-to-end API suites", "s13-3"),
    (1, "13.4", "Acceptance verification matrix", "s13-4"),
    (1, "13.5", "Known limitations", "s13-5"),
    (0, "14", "Internship Outcomes and Engineering Reflection", "s14"),
    (1, "14.1", "Delivery timeline by phase", "s14-1"),
    (1, "14.2", "Challenges and resolutions", "s14-2"),
    (1, "14.3", "Competencies demonstrated", "s14-3"),
    (0, "15", "Conclusion and Roadmap", "s15"),
    (0, "", "Appendix A - Repository Layout", "app-a"),
    (0, "", "Appendix B - Glossary", "app-b"),
    (0, "", "Appendix C - Links and Artefacts", "app-c"),
]


def block_2_exec():
    return [
        pagebreak(),
        h1("", "Executive Summary", key="exec-summary"),
        p("Public-sector and enterprise procurement runs on tenders: long, legally "
          "binding documents that specify what must be delivered, who is allowed to bid, "
          "how the bid will be judged, and what happens when something goes wrong. A single "
          "invitation to tender routinely runs to several hundred pages across a main "
          "document, technical annexes, price schedules and forms. Bid teams read this "
          "material under deadline pressure, then re-express it three more times - as a "
          "compliance matrix, as a risk register for management, and as a written proposal.",
          style="lead"),
        p("Each of those re-expressions is a place where a bidder loses points or is "
          "disqualified outright. A missed mandatory form, a liability clause nobody "
          "escalated, a requirement answered with marketing language instead of evidence - "
          "all are common, and all are detectable from the document itself. The AI Tender & "
          "Bid Management Copilot turns that detection into a repeatable, auditable workflow."),

        h2("", "What the platform does"),
        p("The Copilot is a multi-tenant web application organised around a single tender. "
          "A user creates a tender, uploads its documents, and the platform then derives four "
          "artefacts, each of which can be inspected, edited, versioned and exported:"),
        bullets([
            "**Tender intelligence** - page-level text, classified sections, extracted tables "
            "and a mined list of individual requirements with page provenance.",
            "**Risk register** - contractual, financial, technical and timeline exposures "
            "detected by deterministic clause rules, enriched by a grounded language model "
            "and scored on a 0 to 100 scale.",
            "**Compliance matrix** - every requirement assessed against the bidder's own "
            "company knowledge as compliant, partially compliant, non-compliant, not "
            "verifiable or needing review, with the exact clause quoted as evidence.",
            "**Bid draft** - a sixteen-section proposal generated only from tender "
            "requirements, compliance findings and company evidence, with explicit "
            "placeholders wherever information is genuinely missing.",
        ]),
        p("A retrieval-augmented chat layer sits across all of it: users ask questions in "
          "natural language and receive streamed answers with clickable citations that jump "
          "to the page the answer came from. The assistant is explicitly permitted to say "
          "that the documents do not contain an answer."),

        h2("", "Architecture in one paragraph"),
        p("The system is deliberately split into three independently deployable tiers. A "
          "React 19 single-page application is served from the Vercel edge network. All of its "
          "traffic terminates at a Node.js 20 / Express 5 API on Render, which owns "
          "authentication, authorisation, rate limiting, persistence and document storage. "
          "Heavy document and language work happens in a Python 3.11 / FastAPI microservice, "
          "also on Render, which the browser can never address directly: the API is the only "
          "client. Metadata lives in MongoDB Atlas; vectors live in ChromaDB on a persistent "
          "volume; language-model calls go to Groq, with OpenAI-compatible endpoints as an "
          "alternative."),

        table(
            ["Dimension", "Delivered capability", "Evidence in repository"],
            [
                ["Document intake", "PDF and DOCX, up to 25 MB and 5 files per request, real "
                 "file-signature validation", "`server/src/middleware/upload.js`, "
                 "`server/src/utils/file-signature.js`"],
                ["Extraction", "Page text, 13 section types, tables, up to 400 requirements",
                 "`ai-service/app/document_processing/`"],
                ["Retrieval", "Hybrid vector + BM25 over 1,000-character chunks, top 6, "
                 "owner-scoped metadata", "`ai-service/rag/`"],
                ["Streaming chat", "SSE with delta, done and persisted events plus citations",
                 "`server/src/routes/chat.routes.js`"],
                ["Risk engine", "28 contractual rules across 7 weighted categories",
                 "`ai-service/risk/taxonomy.py`"],
                ["Compliance", "12 requirement categories, 5 statuses, 3 separate scores",
                 "`ai-service/compliance/`"],
                ["Bid generation", "16 grounded sections, approval workflow, version snapshots",
                 "`ai-service/bid/`, `server/src/services/bid.service.js`"],
                ["Security", "scrypt password hashing, HMAC-SHA256 session tokens, per-user "
                 "rate limits, Helmet, multi-origin CORS", "`server/src/services/local-auth.service.js`"],
                ["Persistence", "23 Mongoose collections with owner-scoped compound indexes",
                 "`server/src/models/`"],
                ["Verification", "6 pytest-style engine suites (435 checks) and 6 end-to-end "
                 "API suites (643 assertions)", "`ai-service/tests/`, `server/test/`"],
            ],
            caption="Delivery summary against the internship brief",
            number=3, widths=[2.2, 6.4, 4.6], first_col_bold=True),

        h2("", "Headline outcomes"),
        bullets([
            "A tender that takes a bid manager two to three days to read and tabulate can be "
            "processed into a searchable, cited, structured record in minutes.",
            "Risk findings and compliance verdicts are **deterministic first**: the rule and "
            "evaluator engines run without any model call, so results remain available when a "
            "provider is rate-limited or a key is absent.",
            "Every generated sentence that carries a claim is checked against retrieved "
            "evidence; unverifiable text is replaced by an explicit placeholder rather than "
            "invented fact.",
            "The whole platform runs on free-tier managed services - Vercel, Render and "
            "MongoDB Atlas M0 - and is reproducible from a Render Blueprint plus a Vercel "
            "project.",
        ]),

        callout("Executive takeaway",
                "The project demonstrates that a small, well-bounded team can ship a "
                "production-shaped AI product by keeping the model on a short leash: "
                "deterministic engines own the verdicts, retrieval owns the facts, and the "
                "language model is used only where fluent prose genuinely helps.", "info"),
    ]


def block_3_intro():
    return [
        pagebreak(),
        h1("1", "Introduction and Business Context", key="s1"),

        h2("1.1", "The tender problem in enterprise procurement", key="s1-1"),
        p("A tender is a structured buying process. The buyer publishes requirements, "
          "eligibility conditions, evaluation criteria and contract terms; suppliers respond "
          "with a technical proposal, a price and a set of evidentiary documents. Because the "
          "process must be defensible, the paperwork is exhaustive, and because it is "
          "exhaustive it is expensive to read."),
        p("The cost is not only reading time. Three failure modes recur across the industry:"),
        numbered([
            "**Silent disqualification.** A mandatory declaration, licence or turnover figure "
            "is missing or below threshold. The bid is rejected before it is ever scored.",
            "**Unpriced contractual exposure.** Liquidated damages, uncapped indemnities, "
            "retention, performance guarantees or aggressive payment terms are accepted "
            "without escalation, and the margin disappears after award.",
            "**Unsupported claims.** The proposal asserts capability the bidder cannot "
            "evidence, which either loses technical marks or creates a contractual promise "
            "the delivery team cannot honour.",
        ]),
        p("Experienced bid teams mitigate all three with discipline: a compliance matrix, a "
          "risk register, and a proposal built from a verified evidence library. The problem "
          "is that this discipline is manual, person-dependent and repeated from scratch for "
          "every tender. It is exactly the kind of structured, repetitive, evidence-bound "
          "work that software - and specifically retrieval-grounded language models - can "
          "support well."),

        h2("1.2", "Problem statement", key="s1-2"),
        callout("Problem statement",
                "Bid teams must convert heterogeneous, lengthy tender documents into a "
                "defensible compliance position, an escalated risk position and an "
                "evidence-backed proposal within a fixed submission window. Today this "
                "conversion is manual, inconsistent between tenders, and impossible to audit "
                "after the fact.", "warn"),
        p("Three constraints shape any solution. First, the output must be **traceable**: a "
          "compliance verdict or risk finding that cannot be pointed back to a page of the "
          "tender is not usable in a bid review. Second, the output must be **safe under "
          "failure**: a language-model outage must degrade the product, not break it. Third, "
          "the output must be **tenant-isolated**: one organisation's documents and company "
          "knowledge may never appear in another's retrieval results."),

        h2("1.3", "Objectives and success criteria", key="s1-3"),
        table(
            ["#", "Objective", "Success criterion adopted"],
            [
                ["O1", "Ingest real tender files reliably",
                 "PDF and DOCX accepted, corrupt and mislabelled files rejected with a clear "
                 "message, page text extracted with per-page provenance"],
                ["O2", "Make the corpus interrogable in natural language",
                 "Answers stream in under a few seconds after retrieval and every claim is "
                 "linked to a page citation; the assistant declines when evidence is absent"],
                ["O3", "Produce an auditable risk position",
                 "Findings carry severity, category, quoted source text and page; reruns are "
                 "versioned rather than overwritten"],
                ["O4", "Produce an auditable compliance position",
                 "Each requirement receives one of five statuses with quoted evidence; "
                 "eligibility readiness is derived, not asserted"],
                ["O5", "Produce a reviewable bid draft",
                 "Sixteen sections generated from evidence, editable, approvable, versioned "
                 "and exportable to PDF"],
                ["O6", "Enforce tenant isolation and least privilege",
                 "No cross-owner read path exists in either MongoDB or ChromaDB; admin "
                 "capabilities are role-gated and logged"],
                ["O7", "Operate on managed free-tier infrastructure",
                 "Frontend, both services and the database are reproducible from configuration "
                 "in the repository"],
            ],
            caption="Objectives traced to measurable success criteria",
            number=4, widths=[0.9, 4.4, 7.9], first_col_bold=True),

        sub("Scope of the engagement",
            "The internship brief covered the full delivery lifecycle of a first industry "
          "project. The table below records what was in scope, what was deliberately "
          "excluded, and what was deferred to a later iteration - the exclusions matter as "
          "much as the inclusions, because they are what made a fourteen-week delivery "
          "realistic."),
        table(
            ["In scope", "Out of scope (this release)", "Deferred / roadmap"],
            [
                ["Multi-tenant tender workspace, owner-scoped CRUD",
                 "Electronic submission to buyer portals", "Buyer-side portal integration"],
                ["PDF/DOCX extraction, sections, tables, requirements",
                 "Legacy binary `.doc` files", "Spreadsheet-native price schedules"],
                ["Hybrid RAG chat with SSE and citations",
                 "Fine-tuning or training custom models", "Domain-adapted embeddings"],
                ["Risk, compliance and bid generation engines",
                 "Contract execution and e-signature", "Clause negotiation assistant"],
                ["Company knowledge base for bidder evidence",
                 "Third-party ERP or CRM synchronisation", "SSO / OIDC identity provider"],
                ["Local scrypt authentication with admin bootstrap",
                 "Password reset email delivery", "Transactional email service"],
                ["Docker images, Render Blueprint and Vercel deployment",
                 "Multi-region active-active deployment", "Autoscaling and Redis-backed limits"],
            ],
            caption="Scope boundaries agreed at project kick-off",
            number=5, widths=[4.3, 4.4, 4.5], first_col_bold=True),
    ]


def block_4_arch():
    return [
        pagebreak(),
        h1("2", "System Architecture", key="s2"),

        h2("2.1", "Architectural drivers", key="s2-1"),
        p("Five forces shaped the design. They are listed in the order they were allowed to "
          "constrain the solution, because that ordering explains most of the trade-offs "
          "documented later."),
        table(
            ["Driver", "Consequence in the design"],
            [
                ["**Untrusted model output.** A language model may hallucinate a deadline or a "
                 "penalty figure.",
                 "Deterministic engines produce verdicts; the model only adds prose, and every "
                 "prose claim is verified against retrieved evidence before it is stored."],
                ["**Data isolation between tenants.** Documents are commercially sensitive.",
                 "`owner` is mandatory at the API layer and again inside every ChromaDB filter; "
                 "omitting it raises an error rather than widening the query."],
                ["**Long-running AI work.** Extraction, indexing and generation can take "
                 "minutes.",
                 "Work is scheduled asynchronously with explicit timeouts and retry endpoints; "
                 "the UI polls status rather than holding a request open."],
                ["**Cost and cold starts on free tiers.**",
                 "Local ONNX embeddings instead of a paid embedding API by default; health "
                 "endpoints are cheap and cache the AI-service probe for ten seconds."],
                ["**Two languages, one contract.** Node owns the domain; Python owns document "
                 "and model work.",
                 "A narrow internal HTTP contract with Pydantic v2 request and response models; "
                 "no shared database writes from the AI tier."],
            ],
            caption="Architectural drivers and their consequences",
            number=6, widths=[5.0, 8.2], first_col_bold=False),

        h2("2.2", "The three-tier decoupled topology", key="s2-2"),
        p("The platform is a classic three-tier system with an explicit, narrow waist at the "
          "API. Tier 1 is a static bundle. Tier 2 is the only trusted boundary. Tier 3 is a "
          "compute appliance that performs transformations and returns data - it holds no "
          "authorisation logic of its own and is never exposed to the internet."),
        figure("fig1-architecture.png",
               "Three-tier topology. The browser terminates only at the Node.js API; the "
               "FastAPI service is reachable exclusively from Tier 2 over the internal "
               "Render network.", 1),

        h3("Tier 1 - presentation"),
        bullets([
            "React 19 with Vite 7, Redux Toolkit for session and UI state, React Router 7 for "
            "26 routes across marketing, authentication, workspace and administration.",
            "Two HTTP clients: an Axios instance with an interceptor that attaches the bearer "
            "token, and a raw `fetch` reader for Server-Sent Events, because `EventSource` "
            "cannot send an `Authorization` header.",
            "Built to static assets and served from the Vercel edge network with a catch-all "
            "rewrite to `index.html`, so deep links such as `/tenders/:id/chat` resolve "
            "client-side.",
        ]),

        h3("Tier 2 - API gateway and domain services"),
        bullets([
            "Express 5 with Helmet, a normalising multi-origin CORS allow-list and a "
            "`trust proxy` setting so Render's forwarded client IP drives rate limiting.",
            "Eleven route modules mapped onto 23 Mongoose models, with business logic isolated "
            "in twelve service modules (documents, indexing, chat, risk, compliance, bid, "
            "reports, storage, users).",
            "Owns every side effect the AI tier must not own: file storage, activity logging, "
            "version pruning, PDF generation with PDFKit, and cascade deletion of vectors and "
            "child documents.",
        ]),

        h3("Tier 3 - AI microservice"),
        bullets([
            "FastAPI with five routers - `/api/documents`, `/api/rag`, `/api/risk`, "
            "`/api/compliance`, `/api/bid` - each exposing a `capabilities` endpoint so the "
            "API tier can report which engines are live.",
            "Stateless apart from the ChromaDB volume: no MongoDB credentials, no user table, "
            "no authorisation decisions. It receives an already-authorised payload.",
            "Optional shared-secret guard: when `AI_SERVICE_API_KEY` is set, requests must "
            "carry `x-internal-api-key` or are rejected before any model work begins.",
        ]),

        h2("2.3", "Request lifecycle across tiers", key="s2-3"),
        p("The path below traces a single compliance assessment, the most representative "
          "cross-tier workflow in the platform, from click to stored verdict."),
        numbered([
            "The SPA posts to `/api/tenders/:id/compliance-assessment` with the bearer token. "
            "Express resolves the token to a live, active user and loads the tender through "
            "`assertTenderAccess`, which permits the owner or an administrator.",
            "The compliance rate limiter checks the per-user minute budget (default 10) and "
            "returns `429` with `Retry-After` when exhausted.",
            "The service assembles a payload: extracted requirements, page text up to the "
            "configured character ceiling, the bidder profile and the company knowledge "
            "documents. It is posted to the AI service with a 300-second timeout.",
            "The AI service classifies and evaluates each requirement, quotes the source "
            "clause, scores three separate figures and returns a typed response.",
            "Node persists an immutable assessment version, the requirement rows and an "
            "activity-log entry, prunes history beyond twenty versions, and returns the "
            "assembled matrix.",
            "The UI renders the matrix; `GET /api/compliance-assessments/:id/report` streams a "
            "server-generated PDF for the bid file.",
        ]),
        callout("Why the slow path is not in the browser",
                "Every step above is bounded by a server-side timeout and recorded as a "
                "version. If the model provider stalls, the request fails cleanly and the "
                "previous assessment remains intact and readable - the user retries rather "
                "than losing work.", "note"),

        h2("2.4", "The security boundary", key="s2-4"),
        p("The boundary is the most important architectural decision in the system, so it is "
          "stated as an invariant rather than a diagram:"),
        callout("Invariant",
                "No browser-originated request is ever routed to the AI service. CORS on the "
                "AI service is not configured to trust the web origin, the service URL is not "
                "present in the frontend bundle, and every AI capability requires a payload "
                "that only the API tier can assemble because it first proves ownership.",
                "risk"),
        p("This gives three concrete properties. Authorisation happens exactly once, in one "
          "place, in one language. Rate limiting cannot be bypassed by calling the AI host "
          "directly. And a compromised AI service cannot read or write tenant metadata, "
          "because it has no database credentials at all."),

        h2("2.5", "Design trade-offs and rejected alternatives", key="s2-5"),
        table(
            ["Decision", "Chosen", "Rejected alternative", "Rationale"],
            [
                ["Service split", "Separate Node API and Python AI service",
                 "Single Node process calling Python libraries via a bridge",
                 "The document and ML ecosystem is Python-native; a bridge would have forced "
                 "either a fragile child process or a rewrite of PyMuPDF and Chroma usage"],
                ["Vector isolation", "`owner` mandatory in every Chroma filter",
                 "One collection per tenant",
                 "Metadata filtering keeps the index maintainable and makes the check auditable "
                 "in one function; per-tenant collections multiply migration cost"],
                ["Verdict source", "Deterministic rules first, LLM second",
                 "Pure LLM assessment",
                 "Reproducible scores, no provider dependency for core output, and a defensible "
                 "audit trail for the bid file"],
                ["Streaming", "SSE over a `fetch` reader",
                 "WebSockets",
                 "One-directional token flow, trivially proxied through Render, and survives "
                 "the platform's buffering rules with `X-Accel-Buffering: no`"],
                ["Auth", "Local scrypt + HMAC session tokens",
                 "Hosted identity provider",
                 "No external dependency or per-seat cost for a first project, while still "
                 "avoiding plaintext or reversible password storage"],
                ["File storage", "Local volume behind a provider interface",
                 "Object storage (S3-compatible)",
                 "The interface exists so the switch is a one-file change; free-tier Render "
                 "disks made local storage sufficient for this release"],
            ],
            caption="Key architectural trade-offs",
            number=7, widths=[2.2, 3.4, 3.2, 4.4], first_col_bold=True),
    ]


def block_5_stack():
    return [
        pagebreak(),
        h1("3", "Technology Stack and Justification", key="s3"),
        p("Every technology in the stack was chosen against a constraint rather than a "
          "preference: free-tier operability, a first professional delivery timeline, or a "
          "capability that the domain genuinely requires. The inventory below is what is "
          "actually pinned in the repository lockfiles and `requirements.txt`.", style="lead"),

        h2("3.1", "Stack inventory", key="s3-1"),
        table(
            ["Layer", "Technology", "Version", "Why it is in the stack"],
            [
                ["Frontend", "React", "19.x", "Concurrent rendering and the hooks model suit a "
                 "data-dense workspace with many independent panels"],
                ["", "Vite", "7.x", "Fast dev server and a small, fully static production "
                 "bundle suited to edge CDN delivery"],
                ["", "Redux Toolkit", "2.x", "Predictable session and workspace state without "
                 "prop drilling across 26 routes"],
                ["", "Tailwind CSS", "3.4", "Design tokens expressed as utility classes keep the "
                 "component library consistent"],
                ["", "React Router", "7.x", "Nested layouts with route guards for "
                 "authenticated and admin-only areas"],
                ["", "Axios", "1.x", "Interceptors for bearer-token injection and normalised "
                 "error surfaces"],
                ["", "Lucide React", "1.x", "A single, tree-shaken icon set for a coherent UI"],
                ["Backend", "Node.js", "20 LTS", "Matches the Render base image and Express 5 "
                 "runtime requirements"],
                ["", "Express", "5.x", "Minimal, well-understood HTTP layer with async error "
                 "propagation"],
                ["", "MongoDB Atlas + Mongoose", "9.x", "Documents with deeply nested "
                 "extraction metadata map naturally; Atlas M0 is free and managed"],
                ["", "Helmet", "8.x", "Security headers and `x-powered-by` suppression in one "
                 "middleware"],
                ["", "Multer", "2.x", "Streaming multipart uploads to a temp directory before "
                 "signature validation"],
                ["", "PDFKit", "0.17", "Server-side report generation without a headless browser"],
                ["AI service", "Python", "3.11", "Required by the pinned ML and parsing stack"],
                ["", "FastAPI + Pydantic", "0.115 / v2", "Typed request and response contracts, "
                 "automatic validation, low overhead"],
                ["", "PyMuPDF", "1.26", "Fast, reliable page-level PDF text and layout access"],
                ["", "python-docx", "1.2", "DOCX paragraph, heading and table traversal"],
                ["", "ChromaDB", "1.0", "Embedded vector store with metadata filtering and a "
                 "single-node persistence model"],
                ["", "LangChain (core, splitters, Groq, OpenAI)", "0.3", "Text splitting "
                 "primitives and provider adapters without adopting an opaque agent framework"],
                ["", "Groq - llama-3.3-70b-versatile", "-", "Very low latency for streamed chat "
                 "and batched enrichment at zero cost during development"],
                ["", "all-MiniLM-L6-v2 (ONNX)", "384-dim", "Local embeddings with no API key, "
                 "no per-request cost and predictable cold-start memory"],
                ["DevOps", "Docker / Docker Compose", "-", "Reproducible multi-service local "
                 "environment including MongoDB and Chroma persistence"],
                ["", "Vercel", "-", "Static hosting, preview deployments and SPA rewrites"],
                ["", "Render", "-", "Docker web services, health checks, managed TLS and "
                 "blueprint-based provisioning"],
            ],
            caption="Technology inventory with justification",
            number=8, widths=[1.5, 3.6, 1.5, 6.6], first_col_bold=True),

        sub("Version pinning and upgrade policy",
            "The two service images pin their dependency sets. The AI service pins exact versions "
          "in `requirements.txt` because embedding and vector-store behaviour is sensitive to "
          "minor upgrades; the API uses caret ranges for libraries with stable public APIs "
          "(Express, Helmet, Mongoose) and relies on `npm ci` against a committed lockfile for "
          "reproducibility. The frontend is the only layer where minor upgrades are adopted "
          "aggressively, because it has no server-side state to migrate."),
        code(
            "# ai-service/requirements.txt (excerpt)\n"
            "fastapi==0.115.0        uvicorn[standard]==0.30.6   pydantic==2.9.2\n"
            "PyMuPDF==1.26.4         python-docx==1.2.0         chromadb==1.0.15\n"
            "langchain-core==0.3.29  langchain-groq==0.2.3      langchain-openai==0.3.0\n"
            "\n"
            "# server/package.json (dependencies)\n"
            "\"cors\": \"^2.8.6\"   \"dotenv\": \"^18.0.10\"  \"express\": \"^5.3.0\"\n"
            "\"helmet\": \"^8.3.0\" \"mongoose\": \"^9.13.1\" \"multer\": \"^2.5.0\"\n"
            "\"pdfkit\": \"^0.17.2\"",
            caption="Dependency pinning at the two service boundaries"),

        callout("Engineering note on model choice",
                "The default local embedding model is deliberately small. A 384-dimension "
                "MiniLM model runs inside the container, needs no key, and keeps retrieval "
                "available even when no provider is reachable. The cost is retrieval quality: "
                "this is why the retriever fuses BM25 lexical scoring with vector similarity "
                "rather than trusting semantics alone.", "info"),
    ]
