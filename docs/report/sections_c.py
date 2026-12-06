"""Data model, API reference, deployment, testing, reflection, conclusion."""
from __future__ import annotations

from blocks import (bullets, callout, code, figure, h1, h2, h3, lead, numbered, p,
                    pagebreak, spacer, sub, table)

GH = "https://github.com/sangamsingh18/tender-copilot"
APP = "https://tender-copilot-woad.vercel.app"
ADMIN = "https://tender-copilot-woad.vercel.app/admin"
API = "https://tender-copilot-api-21uz.onrender.com"
HEALTH = "https://tender-copilot-api-21uz.onrender.com/api/health"
AIH = "https://tender-copilot-ai.onrender.com/health"


def block_12_data():
    return [
        pagebreak(),
        h1("10", "Database and Security Model", key="s10"),
        p("The data model exists to answer one question repeatedly and cheaply: does this "
          "principal own this row? Every collection that represents tenant data carries an "
          "`owner` reference, every composite index begins with `owner`, and every read path "
          "applies it. The security model is the same idea applied to transport, credentials "
          "and model output.", style="lead"),
        figure("fig6-data-model.png",
               "Logical data model. Four columns show the tenancy spine, extracted document "
               "intelligence, conversational and company knowledge, and versioned outputs.", 5),

        h2("10.1", "Collection map and ownership keys", key="s10-1"),
        table(
            ["Collection", "Purpose", "Scoping keys", "Notable constraint"],
            [
                ["`users`", "Principals and roles", "-", "Unique email; `passwordHash` never selected"],
                ["`tenders`", "Tender metadata and counters", "`owner`", "Compound index `{owner, createdAt}`"],
                ["`documents`", "Uploaded file records", "`owner`, `tenderId`, `companyProfileId`",
                 "Unique `storageKey`; checksum index per owner"],
                ["`documentpages`", "Verbatim page text", "`owner`, `documentId`, `tenderId`",
                 "Unique `{documentId, extractionVersion, pageNumber}`"],
                ["`documentsections`", "Classified section spans", "`owner`, `documentId`",
                 "Typed enum of 13 section types"],
                ["`documenttables`", "Extracted tables", "`owner`, `documentId`", "Row payload retained"],
                ["`documentindexes`", "Vector index bookkeeping", "`owner`, `documentId`",
                 "Chunk count and embedding model recorded"],
                ["`requirements`", "Mined obligations", "`owner`, `documentId`, `tenderId`",
                 "Category enum, confidence 0-1"],
                ["`conversations`", "Chat threads", "`owner`, `tenderId`", "Optional document scope"],
                ["`messages`", "Turns with citations", "`owner`, `conversationId`",
                 "Role enum, 20,000-char body cap"],
                ["`companyprofiles`", "Bidder knowledge base", "`owner`", "Structured child rows"],
                ["`bidderprofiles`", "Per-tender bidder record", "`owner`, `tenderId`",
                 "Unique per tender"],
                ["`complianceassessments`", "Compliance runs", "`owner`, `tenderId`", "Versioned, never overwritten"],
                ["`compliancerequirements`", "Matrix rows", "`owner`, `assessmentId`",
                 "Status enum, quoted evidence"],
                ["`complianceconfigs`", "Category and importance weights", "global", "Admin-editable"],
                ["`riskassessments`", "Risk runs", "`owner`, `tenderId`", "Overall score and classification"],
                ["`tenderrisks`", "Individual findings", "`owner`, `assessmentId`",
                 "Dedupe key, severity enum, source page"],
                ["`riskconfigs`", "Category weights", "global", "Admin-editable"],
                ["`bidgenerations`", "Bid drafts", "`owner`, `tenderId`", "Status enum, readiness"],
                ["`bidsections`", "Section content", "`owner`, `generationId`",
                 "AI text preserved beside edited text"],
                ["`bidversions`", "Full snapshots", "`owner`, `generationId`", "Immutable after write"],
                ["`bidrequirementmaps`", "Requirement to section map", "`owner`, `generationId`",
                 "Dedupe key per requirement"],
                ["`activitylogs`", "Audit stream", "`actor`", "Indexed by action and time"],
            ],
            caption="The 23 Mongoose collections",
            number=31, widths=[2.9, 3.4, 3.4, 3.5], first_col_bold=True),

        h2("10.2", "Indexing and data lifecycle", key="s10-2"),
        p("Indexes are designed around the queries the API actually issues. The two most "
          "consequential decisions are documented below because they are the kind of thing that "
          "looks like a detail until a tender with 800 pages arrives."),
        table(
            ["Index", "Collection", "Query it serves"],
            [
                ["`{ owner: 1, createdAt: -1 }`", "tenders", "Owner's tender list, newest first"],
                ["`{ owner: 1, tenderId: 1 }`", "documents", "Tender document panel"],
                ["`{ owner: 1, checksum: 1 }`", "documents", "Duplicate detection on upload"],
                ["`{ documentId: 1, extractionVersion: 1, pageNumber: 1 }` unique", "documentpages",
                 "Ordered page reads and safe reprocessing"],
                ["`{ owner: 1, tenderId: 1, status: 1 }`", "bidgenerations", "Bid list filtered by state"],
                ["`{ owner: 1, tenderId: 1, version: -1 }`", "risk/compliance assessments",
                 "Latest-first history reads"],
                ["`{ actor: 1, createdAt: -1 }`", "activitylogs", "User activity feed"],
                ["`{ action: 1 }`", "activitylogs", "Admin audit filtering"],
            ],
            caption="Representative compound indexes",
            number=32, widths=[5.4, 3.2, 4.6], first_col_bold=True),
        bullets([
            "**Cascade deletion.** Deleting a tender removes its documents, pages, sections, "
            "requirements, conversations, assessments, bids and vectors. The vector delete is "
            "an explicit call (`DELETE /api/rag/tenders/{id}`) because Chroma is not "
            "transactional with MongoDB.",
            "**Version pruning.** Assessment and bid history is capped at 20 versions per "
            "record; the oldest snapshot is removed first so the audit trail has a bounded, "
            "predictable size.",
            "**Text placement.** Page text, message bodies and section content live in their own "
            "collections specifically to keep any single document far below MongoDB's 16 MB BSON "
            "limit.",
        ]),

        h2("10.3", "Security control matrix", key="s10-3"),
        table(
            ["Layer", "Control", "Implementation", "Threat addressed"],
            [
                ["Transport", "TLS everywhere", "Vercel and Render terminate TLS",
                 "Credential and document interception"],
                ["Transport", "Security headers", "Helmet with `x-powered-by` disabled",
                 "Fingerprinting, clickjacking, MIME sniffing"],
                ["Transport", "Multi-origin CORS allow-list", "Normalised `CLIENT_URL` list, "
                 "credentials on, explicit methods", "Cross-site request forgery from unknown origins"],
                ["Identity", "scrypt password hashing", "16-byte salt, 64-byte key, per-user",
                 "Offline credential recovery from a database leak"],
                ["Identity", "HMAC-SHA256 session tokens", "`AUTH_SESSION_SECRET`, 7-day TTL, "
                 "`v1.` prefix", "Token forgery and algorithmic confusion"],
                ["Identity", "Constant-time comparison", "`timingSafeEqual` for both password and "
                 "token checks", "Timing side channels"],
                ["Identity", "Login throttling", "Attempt counter per IP and email",
                 "Online password guessing"],
                ["Authorisation", "Owner scoping", "`assertTenderAccess` / `assertDocumentAccess` "
                 "on every read and write", "Horizontal privilege escalation"],
                ["Authorisation", "Role gating", "`requireAdmin` on all `/api/admin` routes",
                 "Vertical privilege escalation"],
                ["Authorisation", "Vector-level filtering", "`owner` mandatory in `build_where`",
                 "Cross-tenant leakage through retrieval"],
                ["Abuse", "Per-user AI rate limits", "12 / 10 / 8 / 20 requests per minute for "
                 "risk, compliance, bid and chat", "Cost exhaustion and denial of service"],
                ["Input", "File signature validation", "Magic bytes plus DOCX package inspection",
                 "Malicious or disguised uploads"],
                ["Input", "Payload size limits", "1 MB JSON, 25 MB per file, 5 files",
                 "Memory exhaustion"],
                ["Input", "ObjectId and enum validation", "`validateId`, `enumValue`, `optionalEnum`",
                 "NoSQL injection and malformed identifiers"],
                ["Service", "Internal shared secret", "`x-internal-api-key` between API and AI service",
                 "Direct calls to an unlisted service"],
                ["Data", "Secret hygiene", "`.env` git-ignored; Render/Vercel environment variables",
                 "Credential exposure in version control"],
            ],
            caption="Security controls by layer",
            number=33, widths=[1.9, 3.2, 5.3, 2.9], first_col_bold=True),

        sub("Secrets and configuration management",
            "No credential is committed. The repository ships `.env.example` templates that "
          "document every variable with a safe default; real values live only in the Render "
          "environment and the Vercel project settings. `AUTH_SESSION_SECRET` is generated by "
          "the Render Blueprint rather than typed by hand, and `AI_SERVICE_API_KEY` is optional "
          "so the platform can run without it in local development while enforcing it in "
          "production."),
        callout("Development-only escape hatch",
                "`AUTH_DEV_MODE` permits fixed `dev_` bearer tokens for the automated API suites. "
                "It is compiled out in production: `env.authDevMode` is `false` whenever "
                "`NODE_ENV=production`, regardless of the variable's value, and startup logs a "
                "warning whenever it is active.", "warn"),
    ]


def block_13_api():
    return [
        pagebreak(),
        h1("11", "API Reference", key="s11"),
        p("The public API is the Node service. Every browser request targets `/api/*` on the "
          "Render API host; the Python service exposes a parallel internal API that the browser "
          "never sees. All endpoints except health and the two authentication entry points "
          "require a bearer session token.", style="lead"),

        h2("11.1", "Conventions", key="s11-1"),
        table(
            ["Convention", "Rule"],
            [
                ["Base path", "`/api` on the Node service"],
                ["Authentication", "`Authorization: Bearer <session-token>`"],
                ["Content type", "`application/json` except multipart upload and SSE"],
                ["Identifiers", "24-character MongoDB ObjectId strings, validated before use"],
                ["Timestamps", "ISO-8601 strings in UTC"],
                ["Pagination", "`page` and `limit` (bounded server-side) with `total` in the envelope"],
                ["Errors", "`{ \"error\": \"message\" }` with an optional `details` array"],
                ["Rate limits", "`X-RateLimit-Limit`, `X-RateLimit-Remaining`, `X-RateLimit-Reset`, "
                 "`Retry-After` on 429"],
                ["Caching", "`Cache-Control: private, no-store` on identity and session responses"],
            ],
            caption="API conventions",
            number=34, widths=[3.4, 9.8], first_col_bold=True),

        h2("11.2", "Authentication and health", key="s11-2"),
        table(
            ["Method", "Path", "Auth", "Purpose"],
            [
                ["GET", "`/api/health`", "Public", "API status, MongoDB state, AI reachability, uptime"],
                ["POST", "`/api/auth/register`", "Public", "Create account, return session token"],
                ["POST", "`/api/auth/login`", "Public", "Authenticate and return session token"],
                ["POST", "`/api/auth/forgot-password`", "Public", "Explain the admin-managed reset path"],
                ["GET", "`/api/auth/me`", "Bearer", "Hydrate the current session"],
                ["POST", "`/api/auth/sync`", "Bearer", "Refresh the profile after sign-in"],
                ["POST", "`/api/auth/logout`", "Bearer", "Record the logout and clear the client session"],
            ],
            caption="Health and authentication endpoints",
            number=35, widths=[1.3, 4.6, 1.5, 5.8], first_col_bold=True),
        p("`GET /api/health` returns `200` when MongoDB is connected and `503` when it is not, "
          "with the AI service state cached for ten seconds so a container probe cannot amplify "
          "load onto the Python service."),

        h2("11.3", "Tenders and documents", key="s11-3"),
        table(
            ["Method", "Path", "Purpose"],
            [
                ["GET", "`/api/tenders`", "List the owner's tenders with filters and pagination"],
                ["POST", "`/api/tenders`", "Create a tender"],
                ["GET", "`/api/tenders/:id`", "Tender detail with document and assessment summary"],
                ["PATCH", "`/api/tenders/:id`", "Update metadata or status"],
                ["DELETE", "`/api/tenders/:id`", "Cascade delete the tender and all derived artefacts"],
                ["POST", "`/api/tenders/:id/documents`", "Multipart upload of up to 5 PDF/DOCX files"],
                ["GET", "`/api/tenders/:id/documents`", "List documents for the tender"],
                ["GET", "`/api/documents`", "Owner-wide document library across tenders and company"],
                ["GET", "`/api/documents/:id`", "Document record with extraction quality block"],
                ["GET", "`/api/documents/:id/content`", "Full extracted text"],
                ["GET", "`/api/documents/:id/pages/:pageNumber`", "One page of verbatim text"],
                ["GET", "`/api/documents/:id/full-text`", "Assembled text with page markers"],
                ["GET", "`/api/documents/:id/sections`", "Classified sections with page ranges"],
                ["GET", "`/api/documents/:id/requirements`", "Mined requirements with categories"],
                ["GET", "`/api/documents/:id/status`", "Processing status for polling"],
                ["GET", "`/api/documents/:id/index-status`", "Vector indexing status and chunk count"],
                ["POST", "`/api/documents/:id/index`", "Index synchronously"],
                ["POST", "`/api/documents/:id/index/async`", "Schedule indexing in the background"],
                ["GET", "`/api/documents/:id/download`", "Stream the original file"],
                ["POST", "`/api/documents/:id/reprocess`", "Re-run extraction under a new version"],
                ["DELETE", "`/api/documents/:id`", "Delete the document and its vectors"],
            ],
            caption="Tender and document endpoints",
            number=36, widths=[1.3, 6.6, 5.3], first_col_bold=True),

        h2("11.4", "Chat, risk, compliance and bid endpoints", key="s11-4"),
        table(
            ["Method", "Path", "Purpose"],
            [
                ["POST", "`/api/chat/search`", "Semantic search across a tender's chunks"],
                ["POST", "`/api/chat/conversations`", "Create a conversation"],
                ["GET", "`/api/chat/conversations`", "List conversations"],
                ["GET", "`/api/chat/conversations/:id`", "Conversation with messages and citations"],
                ["POST", "`/api/chat/conversations/:id/messages`", "Non-streaming answer"],
                ["POST", "`/api/chat/conversations/:id/messages/stream`", "SSE streaming answer"],
                ["DELETE", "`/api/chat/conversations/:id`", "Delete a conversation"],
                ["POST", "`/api/tenders/:id/risk-assessment`", "Run a risk assessment"],
                ["GET", "`/api/tenders/:id/risk-assessment`", "Latest assessment"],
                ["GET", "`/api/tenders/:id/risk-assessment/history`", "Version history"],
                ["GET", "`/api/risk-assessments/:id`", "One assessment version"],
                ["GET", "`/api/risk-assessments/:id/risks`", "Paginated findings"],
                ["GET", "`/api/risk-assessments/:id/report`", "PDF report"],
                ["POST", "`/api/risk-assessments/:id/retry`", "Retry a failed run"],
                ["PATCH", "`/api/risk-assessments/:id/review`", "Reviewer disposition"],
                ["PATCH", "`/api/risks/:id`", "Edit one finding"],
                ["POST", "`/api/tenders/:id/compliance-assessment`", "Run a compliance assessment"],
                ["GET", "`/api/tenders/:id/compliance-assessment`", "Latest matrix"],
                ["GET", "`/api/tenders/:id/compliance-assessment/history`", "Version history"],
                ["GET/PUT", "`/api/tenders/:id/bidder-profile`", "Read or update bidder evidence"],
                ["GET", "`/api/compliance-assessments/:id/matrix`", "Grouped matrix"],
                ["GET", "`/api/compliance-assessments/:id/requirements`", "Filtered matrix rows"],
                ["GET", "`/api/compliance-assessments/:id/report`", "PDF export"],
                ["PATCH", "`/api/compliance-requirements/:id`", "Reviewer override"],
                ["GET/POST", "`/api/company-profiles`", "List or create company profiles"],
                ["GET/PATCH/DELETE", "`/api/company-profiles/:id`", "Profile detail and lifecycle"],
                ["POST/DELETE", "`/api/company-profiles/:id/documents`", "Attach or detach capability evidence"],
                ["GET", "`/api/company-profiles/:id/evidence`", "Retrieve indexed company evidence"],
                ["POST", "`/api/tenders/:id/bid-generation`", "Generate a bid draft"],
                ["GET", "`/api/tenders/:id/bid-generation`", "Latest draft"],
                ["GET", "`/api/tenders/:id/bid-generation/history`", "Draft history"],
                ["GET", "`/api/bid-generations/:id`", "Draft detail with sections"],
                ["GET", "`/api/bid-generations/:id/progress`", "Generation progress"],
                ["PATCH", "`/api/bid-sections/:id`", "Edit section content"],
                ["POST", "`/api/bid-sections/:id/regenerate`", "Regenerate one section"],
                ["PATCH", "`/api/bid-sections/:id/review`", "Approve or reject a section"],
                ["PUT", "`/api/bid-generations/:id/financial-proposal`", "Set pricing lines"],
                ["GET", "`/api/bid-generations/:id/history`", "Snapshot list"],
                ["GET", "`/api/bid-generations/:id/compare`", "Compare two versions"],
                ["POST", "`/api/bid-generations/:id/restore`", "Restore a snapshot"],
                ["GET", "`/api/bid-generations/:id/export`", "Export the proposal to PDF"],
            ],
            caption="Chat, risk, compliance and bid endpoints",
            number=37, widths=[1.7, 8.0, 3.5], first_col_bold=True),

        h2("11.5", "Dashboard, admin and internal AI routes", key="s11-5"),
        table(
            ["Method", "Path", "Auth", "Purpose"],
            [
                ["GET", "`/api/dashboard/overview`", "Bearer", "Counts, trends, bid pipeline, deadlines"],
                ["GET", "`/api/dashboard/activity`", "Bearer", "Recent activity for the signed-in user"],
                ["GET", "`/api/admin/stats`", "Admin", "Platform-wide metrics and AI provider state"],
                ["GET", "`/api/admin/ai`", "Admin", "AI service capability probe"],
                ["GET", "`/api/admin/users`", "Admin", "User list with search and status filters"],
                ["PATCH", "`/api/admin/users/:id/role`", "Admin", "Promote or demote a user"],
                ["PATCH", "`/api/admin/users/:id/status`", "Admin", "Enable or disable an account"],
                ["GET", "`/api/admin/tenders`", "Admin", "Cross-tenant tender monitoring"],
                ["GET", "`/api/admin/activity`", "Admin", "Filterable audit stream"],
                ["GET/PATCH", "`/api/admin/risk-config`", "Admin", "Read or update risk weights"],
                ["GET/PATCH", "`/api/admin/compliance-config`", "Admin", "Read or update compliance weights"],
            ],
            caption="Dashboard and admin endpoints",
            number=38, widths=[1.5, 5.4, 1.4, 4.9], first_col_bold=True),
        p("The AI service mirrors these capabilities internally under `/api/documents`, "
          "`/api/rag`, `/api/risk`, `/api/compliance` and `/api/bid`, plus a public `/health` "
          "endpoint that reports embedding, vector store, LLM and engine availability. Each "
          "router also exposes `/capabilities` so the API tier can present accurate engine "
          "status without guessing."),

        h2("11.6", "Error model", key="s11-6"),
        table(
            ["Status", "Meaning", "Typical trigger"],
            [
                ["400", "Bad request", "Invalid ObjectId, missing field, unsupported file extension"],
                ["401", "Unauthorized", "Missing, malformed, expired or revoked session token"],
                ["403", "Forbidden", "Accessing another owner's tender or a non-admin route"],
                ["404", "Not found", "Unknown tender, document or assessment id"],
                ["409", "Conflict", "Duplicate checksum, assessment already running, no extracted content"],
                ["413", "Payload too large", "File above `UPLOAD_MAX_MB`"],
                ["429", "Too many requests", "Per-user AI budget exhausted or login throttled"],
                ["500", "Internal error", "Unhandled fault; response is deliberately generic"],
                ["503", "Service unavailable", "MongoDB disconnected; health reports `degraded`"],
            ],
            caption="HTTP status semantics",
            number=39, widths=[1.2, 3.4, 8.6], first_col_bold=True),
        p("Internal faults return a generic message with the detail logged server-side, so a "
          "stack trace or driver message never reaches a client. Validation and authorisation "
          "failures return specific, actionable text because the user needs it to correct the "
          "request."),
    ]


def block_14_deploy():
    return [
        pagebreak(),
        h1("12", "Deployment Architecture", key="s12"),
        p("The platform runs entirely on managed services: Vercel for the static frontend, two "
          "Render Docker web services for the API and AI tiers, and MongoDB Atlas for "
          "persistence. The whole environment is reproducible from three artefacts in the "
          "repository - `render.yaml`, the two Dockerfiles and `client/vercel.json`.", style="lead"),
        figure("fig4-deployment.png",
               "Production deployment topology across Vercel, Render, MongoDB Atlas and the "
               "model provider.", 6),

        h2("12.1", "Cloud topology", key="s12-1"),
        table(
            ["Component", "Platform", "Runtime", "Public endpoint"],
            [
                ["Frontend SPA", "Vercel", "Static build from Vite", f"[{APP}]({APP})"],
                ["Admin console", "Vercel", "Same bundle, guarded routes", f"[{ADMIN}]({ADMIN})"],
                ["Backend API", "Render", "Docker, Node 20 alpine", f"[{API}]({API})"],
                ["API health", "Render", "Health check path `/api/health`", f"[{HEALTH}]({HEALTH})"],
                ["AI service", "Render", "Docker, Python 3.11 slim",
                 "Internal; health at "
                 f"[{AIH}]({AIH})"],
                ["Database", "MongoDB Atlas", "M0 shared cluster, TLS + SRV", "Private connection string"],
                ["Vector store", "Render volume", "ChromaDB at `/app/chroma_db`", "Not exposed"],
                ["Document storage", "Render volume", "`/app/storage/documents`", "Proxied via API"],
            ],
            caption="Deployed components and endpoints",
            number=40, widths=[2.8, 2.2, 4.2, 3.9], first_col_bold=True),

        h2("12.2", "Container and blueprint configuration", key="s12-2"),
        bullets([
            "Both images follow the same shape: a pinned dependency stage, a slim runtime stage, "
            "a non-root user, a `HEALTHCHECK` that calls the service's own health endpoint, and "
            "a command that binds `0.0.0.0` on the platform-injected `$PORT`.",
            "The API image creates `/app/storage/documents` and hands ownership to the `node` "
            "user, because uploaded files must outlive the container and remain writable.",
            "`render.yaml` declares both services as `type: web` with `runtime: docker`, points "
            "at the correct Dockerfile and build context, sets `healthCheckPath`, and wires "
            "`AI_SERVICE_URL` into the API from the AI service's own host and port - so the two "
            "services find each other without a hard-coded URL.",
            "Persistent `disk` blocks are present but commented, because Render disks require a "
            "paid plan. On a Starter plan they are uncommented to make uploaded documents and "
            "the Chroma index survive deploys.",
            "`client/vercel.json` contains a single catch-all rewrite to `index.html`, which is "
            "what allows React Router deep links such as `/tenders/:id/chat` to survive a "
            "browser refresh.",
        ]),
        code(
            "# render.yaml (excerpt)\n"
            "services:\n"
            "  - type: web\n"
            "    name: tender-copilot-ai\n"
            "    runtime: docker\n"
            "    dockerfilePath: ./ai-service/Dockerfile\n"
            "    dockerContext: ./ai-service\n"
            "    healthCheckPath: /health\n"
            "  - type: web\n"
            "    name: tender-copilot-api\n"
            "    runtime: docker\n"
            "    dockerfilePath: ./server/Dockerfile\n"
            "    dockerContext: ./server\n"
            "    healthCheckPath: /api/health\n"
            "    envVars:\n"
            "      - key: AI_SERVICE_URL\n"
            "        fromService: { type: web, name: tender-copilot-ai, property: hostport }",
            caption="Blueprint excerpt showing service wiring"),

        h2("12.3", "Environment variables", key="s12-3"),
        table(
            ["Service", "Variable", "Default", "Purpose"],
            [
                ["client", "`VITE_API_BASE_URL`", "`/api`", "API base; unset locally to use the Vite proxy"],
                ["client", "`VITE_APP_NAME`", "-", "Display name in the shell"],
                ["server", "`NODE_ENV`", "`development`", "Enables production-only guards"],
                ["server", "`PORT`", "`5000`", "Injected by Render"],
                ["server", "`CLIENT_URL`", "`http://localhost:5173`", "Comma-separated CORS allow-list"],
                ["server", "`MONGODB_URI`", "-", "Atlas connection string"],
                ["server", "`AI_SERVICE_URL`", "`http://localhost:8000`", "Internal AI base URL"],
                ["server", "`AI_SERVICE_API_KEY`", "empty", "Shared secret sent as `x-internal-api-key`"],
                ["server", "`AUTH_SESSION_SECRET`", "generated", "HMAC key for session tokens"],
                ["server", "`AUTH_TOKEN_TTL_DAYS`", "`7`", "Session lifetime"],
                ["server", "`ADMIN_EMAILS`", "empty", "Bootstrap administrator addresses"],
                ["server", "`UPLOAD_MAX_MB` / `UPLOAD_MAX_FILES`", "`25` / `5`", "Upload limits"],
                ["server", "`STORAGE_PROVIDER` / `STORAGE_LOCAL_DIR`", "`local` / `storage/documents`",
                 "Storage backend and path"],
                ["server", "`CHAT_RATE_LIMIT_PER_MINUTE`", "`20`", "Chat budget per user"],
                ["server", "`RISK_RATE_LIMIT_PER_MINUTE`", "`12`", "Risk budget per user"],
                ["server", "`COMPLIANCE_RATE_LIMIT_PER_MINUTE`", "`10`", "Compliance budget per user"],
                ["server", "`BID_RATE_LIMIT_PER_MINUTE`", "`8`", "Bid generation budget per user"],
                ["server", "`*_TIMEOUT_MS`", "90k - 300k", "Per-capability upstream timeouts"],
                ["ai", "`LLM_PROVIDER`", "`groq`", "`groq` or `openai`"],
                ["ai", "`GROQ_API_KEY` / `GROQ_MODEL`", "- / llama-3.3-70b", "Chat completion provider"],
                ["ai", "`EMBEDDING_PROVIDER`", "`local`", "`local`, `openai` or `hash`"],
                ["ai", "`CHROMA_PERSIST_DIR`", "`./chroma_db`", "Vector persistence path"],
                ["ai", "`CHUNK_SIZE` / `CHUNK_OVERLAP`", "`1000` / `150`", "Chunking geometry"],
                ["ai", "`RAG_TOP_K` / `RAG_HYBRID`", "`6` / `true`", "Retrieval depth and fusion"],
                ["ai", "`RISK_USE_LLM` / `COMPLIANCE_USE_LLM` / `BID_USE_LLM`", "`true`",
                 "Model enrichment switches"],
                ["ai", "`OCR_ENABLED` / `OCR_MAX_PAGES`", "`false` / `50`", "Optional OCR"],
            ],
            caption="Environment variables by service",
            number=41, widths=[1.5, 4.6, 2.7, 4.4], first_col_bold=True),

        sub("Release process and operational runbook",
            numbered([
            "**Local parity.** `docker compose up --build` starts MongoDB 7, the AI service and "
            "the API with health-checked dependencies and named volumes for data, documents and "
            "vectors. The frontend runs separately under Vite with a proxy to port 5000.",
            "**Continuous deployment.** Pushes to the main branch build the Vercel project and "
            "both Render services independently. Each platform builds from its own Dockerfile, "
            "so a change to one tier does not rebuild the others.",
            "**Verification after deploy.** The runbook checks `GET /api/health` for "
            "`database: connected` and `aiService: ok`, then `GET /health` on the AI service for "
            "embedding, vector store and LLM state.",
            "**Cold starts.** Free-tier Render services sleep after inactivity; the first "
            "request after idle can take tens of seconds. The AI client timeouts are configured "
            "above the observed cold-start envelope so the first real request succeeds rather "
            "than timing out.",
            "**Rollback.** Render retains previous deploys and Vercel retains immutable "
            "deployments, so rollback is a platform action, not a git revert.",
            ])),
        callout("Operational caveat worth documenting",
                "Without the paid disk blocks, a redeploy resets `/app/chroma_db` and "
                "`/app/storage/documents` while MongoDB keeps its metadata. The recovery path is "
                "`POST /api/documents/:id/reprocess` followed by re-indexing, which is why "
                "extraction is versioned and idempotent rather than one-shot.", "warn"),

    ]
def block_15_testing():
    return [
        pagebreak(),
        h1("13", "Testing and Verification", key="s13"),
        p("Testing was written against running services rather than mocks wherever possible. "
          "The suites start real Docker services, upload real PDF and DOCX fixtures, and assert "
          "on real extraction, retrieval and scoring output. This is slower and harder to keep "
          "green than unit tests with doubles, but it is the only kind of test that proves an "
          "end-to-end claim about a multi-service AI product.", style="lead"),

        h2("13.1", "Test strategy and coverage", key="s13-1"),
        table(
            ["Level", "Location", "Tooling", "Scope", "Checks"],
            [
                ["Engine unit and integration", "`ai-service/tests/`", "Plain Python runners "
                 "with a shared assertion helper", "Extraction, RAG, risk, compliance, bid, OCR "
                 "plumbing", "435"],
                ["API end-to-end", "`server/test/`", "Node ESM scripts against live services",
                 "Documents, indexing, chat, risk, compliance, bid, dashboard", "643"],
                ["Deployment smoke", "Manual runbook", "HTTP health probes",
                 "MongoDB reachability, AI reachability, SPA routing", "4 probes"],
            ],
            caption="Test levels and volumes",
            number=42, widths=[2.6, 2.4, 2.9, 4.1, 1.2], first_col_bold=True),
        p("The AI service suites are organised by capability and are runnable independently, "
          "which matters when iterating on one engine:"),
        table(
            ["Suite", "Focus"],
            [
                ["`test_extraction.py`", "Page text, section detection, table extraction, requirement mining"],
                ["`test_rag.py`", "Chunking, embedding, owner filtering, hybrid fusion, citation assembly"],
                ["`test_risk.py`", "Rule matching, score modifiers, weighting, classification bands"],
                ["`test_compliance.py`", "Status evaluation, threshold logic, three-figure scoring"],
                ["`test_bid.py`", "Section generation, grounding verification, placeholder behaviour"],
                ["`test_ocr_plumbing.py`", "OCR availability detection and graceful degradation"],
            ],
            caption="AI service test suites",
            number=43, widths=[3.4, 9.8], first_col_bold=True),

        h2("13.2", "Service-level suites", key="s13-2"),
        p("Each suite asserts on behaviour that a reviewer could challenge. Representative "
          "examples of what is actually verified:"),
        bullets([
            "A scanned page is flagged `isScanned: true` and OCR is reported unavailable rather "
            "than silently skipped.",
            "A query issued by owner A never returns a chunk belonging to owner B, including "
            "when the document ids are supplied explicitly.",
            "A short submission window produces a timeline risk only when the deadline is "
            "inside the configured threshold, and the finding quotes the deadline sentence.",
            "A requirement with no bidder evidence becomes `not_verifiable`, not "
            "`non_compliant`, and blocks eligibility readiness.",
            "A bid section whose model output introduces an unsupported figure is rejected and "
            "the deterministic draft is retained.",
            "Score modifiers behave monotonically: a higher penalty percentage never produces a "
            "lower risk score than a lower one.",
        ]),

        h2("13.3", "End-to-end API suites", key="s13-3"),
        table(
            ["Suite", "What it proves"],
            [
                ["`phase4.api.test.mjs`", "Upload, signature rejection, page text, sections, "
                 "requirements and reprocessing across PDF and DOCX fixtures"],
                ["`phase5.api.test.mjs`", "Indexing, retrieval isolation, streaming chat events, "
                 "citation accuracy, admin statistics and vector cleanup"],
                ["`phase6.api.test.mjs`", "Risk assessment accuracy against known clauses, "
                 "duplicate prevention, versioning, review workflow, PDF report, RBAC"],
                ["`phase7.api.test.mjs`", "Compliance matrix, eligibility gating, evidence "
                 "grounding, concurrency, retries, rate limiting, cascade deletion"],
                ["`phase8.api.test.mjs`", "Company knowledge, bid generation, section editing, "
                 "reviewer workflow, financial arithmetic, versioning, export"],
                ["`phase9.api.test.mjs`", "Read-only workspace endpoints: owner scoping, "
                 "pagination, filters and dashboard aggregate consistency"],
            ],
            caption="End-to-end API suites",
            number=44, widths=[3.2, 10.0], first_col_bold=True),
        callout("How the suites authenticate",
                "The end-to-end suites use `AUTH_DEV_MODE`, which accepts fixed `dev_` bearer "
                "tokens in non-production environments only. This keeps the tests deterministic "
                "without weakening production authentication, and the mode is impossible to "
                "enable when `NODE_ENV=production`.", "note"),

        h2("13.4", "Acceptance verification matrix", key="s13-4"),
        table(
            ["Objective", "Verification performed", "Result"],
            [
                ["O1 - reliable ingestion", "PDF and DOCX fixtures uploaded; corrupt, empty and "
                 "mislabelled files rejected with specific messages", "Pass"],
                ["O2 - interrogable corpus", "Streaming answers produced with page citations; "
                 "out-of-scope question returns `insufficientEvidence`", "Pass"],
                ["O3 - auditable risk", "Known clauses produce expected rules and severity; "
                 "rerun creates a new version and preserves the old", "Pass"],
                ["O4 - auditable compliance", "Every requirement receives exactly one status with "
                 "quoted evidence; eligibility blocks on unverified mandatory rows", "Pass"],
                ["O5 - reviewable bid", "16 sections generated, edited, approved, versioned and "
                 "exported; placeholders listed as missing information", "Pass"],
                ["O6 - isolation and privilege", "Cross-owner reads return 403/404; admin routes "
                 "reject non-admin tokens; vector queries filter on owner", "Pass"],
                ["O7 - managed infrastructure", "Both services built from Dockerfiles on Render; "
                 "SPA served from Vercel with working deep links", "Pass"],
            ],
            caption="Objectives against verification evidence",
            number=45, widths=[2.6, 8.2, 1.4], first_col_bold=True),

        sub("Known limitations",
            "An honest report lists what is not yet done. Each item below is a deliberate "
          "trade-off for a fourteen-week first delivery, not an oversight."),
        table(
            ["Limitation", "Impact", "Mitigation in this release", "Next step"],
            [
                ["Rate limits are in-process", "Multiple API instances would each allow a full "
                 "budget", "Single-instance deployment documented explicitly",
                 "Move buckets to Redis"],
                ["Chroma is single-node", "No horizontal vector scaling",
                 "Persistent volume and explicit reindex path", "Managed vector database"],
                ["No email provider", "Password reset is admin-managed",
                 "`forgot-password` states this honestly instead of pretending",
                 "Transactional email service"],
                ["OCR requires a system binary", "Scanned tenders need configuration",
                 "Quality block flags low coverage", "Bundle Tesseract in the image"],
                ["Free-tier cold starts", "First request after idle is slow",
                 "Client timeouts sized above the cold-start envelope", "Paid always-on instance"],
                ["No SSO", "Accounts are local only",
                 "scrypt, HMAC tokens and role gating are production-shaped",
                 "OIDC / SAML provider"],
            ],
            caption="Known limitations and planned mitigations",
            number=46, widths=[2.7, 3.2, 3.9, 3.4], first_col_bold=True),
    ]


def block_16_outcomes():
    return [
        pagebreak(),
        h1("14", "Internship Outcomes and Engineering Reflection", key="s14"),
        p("This was the first project of the internship, and the most useful outcome was not a "
          "feature list but a working method: specify the contract between services, build the "
          "deterministic path first, then add the model where it earns its place.", style="lead"),

        h2("14.1", "Delivery timeline by phase", key="s14-1"),
        table(
            ["Phase", "Delivered", "Key decision made"],
            [
                ["1 - Foundation", "Repository skeleton, Express app, MongoDB connection, health "
                 "endpoint, Docker Compose", "Three-tier split from day one rather than "
                 "retrofitting services later"],
                ["2 - Identity", "Local scrypt auth, HMAC sessions, RBAC, admin bootstrap",
                 "Self-contained sessions so the API could stay stateless on ephemeral hosts"],
                ["3 - Ingestion", "Upload, signature validation, storage provider, page extraction",
                 "Store page text in a child collection to stay clear of the BSON ceiling"],
                ["4 - Intelligence", "Sections, tables, requirement mining, quality reporting",
                 "Provenance over volume: fewer, locatable requirements"],
                ["5 - Retrieval", "Chunking, embeddings, Chroma, hybrid search, SSE chat, citations",
                 "Fuse BM25 with vectors because tender vocabulary defeats pure semantics"],
                ["6 - Risk", "28 rules, weighted scoring, LLM enrichment, versions, PDF",
                 "The model may add findings but never the number"],
                ["7 - Compliance", "12 categories, 5 statuses, three scores, matrix, review",
                 "Missing evidence means not-verifiable, never non-compliant"],
                ["8 - Bid", "Company knowledge, 16 sections, grounding verification, exports",
                 "Deterministic draft first; model output is optional polish subject to verification"],
                ["9 - Workspace", "Dashboard, analytics, document library, bid list",
                 "Read-only aggregate endpoints so new screens cannot mutate state"],
                ["10 - Hardening", "Rate limits, timeouts, retries, cascade deletion, runbook",
                 "Bound every expensive path explicitly"],
            ],
            caption="Ten delivery phases",
            number=47, widths=[2.2, 5.8, 5.2], first_col_bold=True),

        h2("14.2", "Challenges and resolutions", key="s14-2"),
        table(
            ["Challenge", "Symptom", "Resolution", "Lesson carried forward"],
            [
                ["Streamed answers arrived all at once", "Users saw nothing for several seconds, "
                 "then the full text", "Set `X-Accel-Buffering: no` and flush headers before the "
                 "first event", "Streaming is a proxy concern as much as an application concern"],
                ["Dynamic container ports", "Health checks failed on Render",
                 "Bind `0.0.0.0:$PORT` with a container-level `HEALTHCHECK` that reads the same "
                 "variable", "Never hard-code a port in a container image"],
                ["Trailing-slash CORS mismatches", "Frontend blocked intermittently",
                 "Normalise every configured origin by stripping trailing slashes before "
                 "comparison", "Configuration is input; validate and normalise it"],
                ["Large tenders approached BSON limits", "Document writes failed at scale",
                 "Move page text and message bodies into child collections with per-page reads",
                 "Model for the largest realistic document, not the fixture"],
                ["Hallucinated figures in draft sections", "Plausible but unsupported numbers in "
                 "generated text", "Post-generation verification against the supplied evidence, "
                 "with fallback to the deterministic draft",
                 "Trust is a pipeline property, not a prompt property"],
                ["Free-tier cold start timeouts", "First AI request after idle failed",
                 "Raise upstream timeouts above the observed cold-start envelope and keep the "
                 "health probe cached", "Measure the platform, then set the timeout"],
                ["Cross-tenant retrieval risk", "A filtering bug would be a data breach",
                 "Make `owner` mandatory in the filter builder and raise when it is absent",
                 "Design the API so the unsafe call is impossible to express"],
            ],
            caption="Challenges encountered and how they were resolved",
            number=48, widths=[2.8, 3.2, 3.9, 3.3], first_col_bold=True),

        h2("14.3", "Competencies demonstrated", key="s14-3"),
        table(
            ["Competency", "Evidence in this project"],
            [
                ["System design", "Three-tier decomposition with an explicit trust boundary, "
                 "bounded contracts and documented trade-offs"],
                ["API engineering", "61 REST endpoints plus an SSE endpoint, consistent error "
                 "semantics, pagination and rate limiting"],
                ["Data modelling", "23 collections with owner-scoped compound indexes, versioned "
                 "history and deliberate text placement"],
                ["Applied AI engineering", "Hybrid retrieval, grounded prompting, post-generation "
                 "verification, graceful degradation without a provider"],
                ["Security engineering", "scrypt, HMAC tokens, constant-time comparison, RBAC, "
                 "multi-origin CORS, upload validation, secret hygiene"],
                ["Testing", "435 engine checks and 643 end-to-end assertions against live services"],
                ["DevOps", "Two Docker images, Compose orchestration, a Render Blueprint and a "
                 "Vercel deployment with SPA rewrites"],
                ["Technical writing", "This document, plus a repository README describing "
                 "architecture, setup and deployment"],
            ],
            caption="Competencies and their evidence",
            number=49, widths=[3.6, 9.6], first_col_bold=True),
        p("The single most transferable lesson was about scope discipline in AI features. The "
          "temptation is to let the model do everything, because it can appear to. Every time "
          "the design moved work back into deterministic code - scoring, status evaluation, "
          "completeness checks - the product became easier to test, cheaper to run and easier "
          "to defend in a review."),
    ]


def block_17_conclusion():
    return [
        pagebreak(),
        h1("15", "Conclusion and Roadmap", key="s15"),
        p("The AI Tender & Bid Management Copilot set out to compress the most expensive and "
          "least differentiated part of bidding - reading, tabulating and re-expressing a tender "
          "- into a repeatable, auditable workflow. It delivers that outcome across four "
          "artefacts: structured tender intelligence, a scored risk register, a five-state "
          "compliance matrix, and a sixteen-section evidence-grounded proposal, all with page-"
          "level provenance and version history.", style="lead"),

        h2("", "What was achieved"),
        bullets([
            "A production-shaped three-tier system: React 19 on Vercel, Express 5 on Render, "
            "FastAPI on Render, MongoDB Atlas and ChromaDB, all reproducible from configuration "
            "in the repository.",
            "Two hybrid AI capabilities that are genuinely useful rather than demonstrative: "
            "citation-bound streaming retrieval and evidence-verified proposal drafting, both of "
            "which refuse rather than guess.",
            "A security posture appropriate to commercial documents: scrypt credentials, signed "
            "sessions, owner scoping enforced in two independent layers, role-gated "
            "administration and a complete audit trail.",
            "Verification depth that matches the ambition: 435 engine checks and 643 end-to-end "
            "assertions executed against real services and real documents.",
        ]),

        h2("", "What the project demonstrates"),
        p("Three engineering positions are defensible on the evidence in this report. First, "
          "**deterministic systems should own verdicts**: rules produce the risk score and the "
          "compliance status, and the model writes prose around them. Second, **retrieval is an "
          "access-control surface**: filtering must be structural, mandatory and impossible to "
          "omit. Third, **grounding must be verified after generation**, because a prompt is a "
          "request while a check is a guarantee."),

        h2("", "Roadmap"),
        table(
            ["Horizon", "Initiative", "Why it matters"],
            [
                ["Next", "Redis-backed rate limiting and session revocation",
                 "Makes horizontal scaling safe and lets a compromised session be killed instantly"],
                ["Next", "Transactional email for password reset and review notifications",
                 "Removes the last admin-dependent user flow"],
                ["Near", "Bundle Tesseract in the AI image and enable OCR by default",
                 "Unlocks scanned tender annexes, which are common in public procurement"],
                ["Near", "Object storage provider (S3-compatible) for documents",
                 "Decouples uploaded files from container lifecycle"],
                ["Near", "Clause-level diffing between tender revisions",
                 "An addendum currently requires a full reassessment; a diff shows what changed"],
                ["Later", "Buyer-side portal and e-submission integration",
                 "Closes the loop from analysis to submission"],
                ["Later", "SSO/OIDC and per-workspace team roles",
                 "Required for enterprise adoption beyond a single bidder account"],
                ["Later", "Fine-tuned or domain-adapted embeddings",
                 "Improves retrieval on procurement vocabulary without relying on lexical fusion"],
            ],
            caption="Roadmap sequenced by risk and value",
            number=50, widths=[1.4, 5.9, 5.9], first_col_bold=True),

        callout("Closing statement",
                "Delivered as the first industry-level project of the internship at RICOZ "
                "INNOVATION, this platform moved from a blank repository to a deployed, tested, "
                "multi-service AI product. It is a working system rather than a prototype: it "
                "has an architecture with stated trade-offs, a security model with named "
                "controls, a test suite with counted assertions, and a deployment that a second "
                "engineer could reproduce from the repository alone.", "info"),
    ]


def block_18_appendix():
    return [
        pagebreak(),
        h1("", "Appendix A - Repository Layout", key="app-a"),
        code(
            "tender-copilot/\n"
            "  client/                    React 19 + Vite 7 + Tailwind SPA\n"
            "    src/components/          UI primitives, marketing, bid, risk, compliance, chat\n"
            "    src/features/            Redux slices and AuthProvider\n"
            "    src/layouts/             Marketing, Auth and Dashboard shells\n"
            "    src/pages/               Workspace, tender, document, chat and admin screens\n"
            "    src/services/            Axios client and SSE stream reader\n"
            "    vercel.json              SPA catch-all rewrite\n"
            "  server/                    Node.js 20 + Express 5 API\n"
            "    src/config/              env.js, db.js\n"
            "    src/middleware/          auth, rate-limit, require-db, upload\n"
            "    src/models/              23 Mongoose schemas\n"
            "    src/routes/              11 route modules (61 endpoints)\n"
            "    src/services/            domain logic, storage, PDF builders, AI client\n"
            "    src/utils/               http-error, validate, signature check, activity log\n"
            "    test/                    phase4 - phase9 end-to-end API suites\n"
            "    Dockerfile               non-root Node 20 alpine image\n"
            "  ai-service/                Python 3.11 + FastAPI microservice\n"
            "    app/routes/              documents, rag, risk, compliance, bid\n"
            "    app/document_processing/ extractor, structure, requirements, validation\n"
            "    rag/                     chunking, embeddings, vector store, retrieval, llm\n"
            "    risk/                    taxonomy, detectors, engine, scoring, report\n"
            "    compliance/              taxonomy, classifier, evaluator, scoring, report\n"
            "    bid/                     taxonomy, generator, grounding, company, report\n"
            "    tests/                   six engine suites plus PDF/DOCX fixtures\n"
            "    Dockerfile               non-root python:3.11-slim image\n"
            "  docker-compose.yml         mongo + ai-service + server with health checks\n"
            "  render.yaml                Render Blueprint for both services\n"
            "  docker.env.example         root Compose environment template\n"
            "  README.md                  architecture, setup and deployment guide",
            caption="Annotated repository layout"),

        h1("", "Appendix B - Glossary", key="app-b"),
        table(
            ["Term", "Definition"],
            [
                ["RFP / ITT", "Request for Proposal / Invitation to Tender - the buyer's published "
                 "requirement set"],
                ["Bid security (EMD)", "A deposit or guarantee submitted with a bid, forfeited on "
                 "withdrawal or failure to sign"],
                ["Performance guarantee (PBG)", "A guarantee securing delivery after award"],
                ["Retention", "A percentage withheld from each payment until acceptance or the end "
                 "of the defect period"],
                ["Liquidated damages", "Pre-agreed compensation for delay or non-performance, "
                 "usually a percentage per day or week"],
                ["Compliance matrix", "A table mapping each tender requirement to a bidder "
                 "response and status"],
                ["Eligibility readiness", "A binary gate: eligible only when every mandatory "
                 "requirement is fully compliant"],
                ["RAG", "Retrieval-Augmented Generation - answering from retrieved source text "
                 "rather than model memory"],
                ["Chunk", "A contiguous excerpt of extracted page text, the unit of retrieval and "
                 "citation"],
                ["Embedding", "A numeric vector representing text meaning, used for similarity search"],
                ["HNSW", "Hierarchical Navigable Small World - the approximate nearest-neighbour "
                 "index used by Chroma"],
                ["BM25", "Okapi Best Match 25 - a lexical ranking function based on term frequency "
                 "and inverse document frequency"],
                ["Hybrid retrieval", "Fusing vector similarity with lexical scoring to cover both "
                 "paraphrase and exact terminology"],
                ["SSE", "Server-Sent Events - a one-way text/event-stream channel from server to browser"],
                ["Grounding", "Constraining generated text to retrieved evidence"],
                ["scrypt", "A memory-hard password hashing function built into Node's crypto module"],
                ["HMAC", "Hash-based message authentication code, used here to sign session tokens"],
                ["Owner scoping", "Filtering every query by the authenticated principal's user id"],
                ["Idempotent", "Safe to repeat without changing the outcome beyond the first run"],
            ],
            caption="Glossary of domain and technical terms",
            number=51, widths=[3.2, 10.0], first_col_bold=True),

        h2("", "Extension and reading map", key="app-b-map"),
        p("The report is written to be read in order, but reviewers rarely do. The map below "
          "points each audience at the shortest path through the material that answers its "
          "questions, and lists the in-repo locations where a claim can be re-verified without "
          "re-reading the prose."),
        table(
            ["If you are", "Read first", "Then", "Verify in"],
            [
                ["A university examiner assessing technical depth",
                 "Sections 2, 4 and 5", "Sections 6 to 9 for the engine-by-engine detail",
                 "`ai-service/` tests and the architecture figure"],
                ["A hiring manager assessing delivery", "Executive Summary and Section 14",
                 "Section 15 for the roadmap and honest limitations",
                 "`server/test/phase*.mjs` and Appendix C"],
                ["A security or platform reviewer", "Section 2.4 and Section 10",
                 "Section 12 for the deployed topology", "`server/src/middleware/` and `render.yaml`"],
                ["A product or bid manager", "Executive Summary and Section 8",
                 "Section 7 for the compliance gate", "The live application links in Appendix C"],
                ["An engineer taking over the code", "Sections 4 to 9",
                 "Section 11 for the API surface", "`README.md` and the docker compose stack"],
            ],
            caption="Reading map by audience",
            number=52, widths=[3.6, 3.4, 4.4, 4.0], first_col_bold=True),

        h1("", "Appendix C - Links and Artefacts", key="app-c"),
        table(
            ["Artefact", "Link"],
            [
                ["GitHub repository", f"[{GH_URL}]({GH_URL})"],
                ["Live frontend (Vercel)", f"[{APP_URL}]({APP_URL})"],
                ["Admin console", f"[{ADMIN_URL}]({ADMIN_URL})"],
                ["Backend API (Render)", f"[{API_URL}]({API_URL})"],
                ["Backend health endpoint", f"[{HEALTH_URL}]({HEALTH_URL})"],
                ["AI service health endpoint", f"[{AIH_URL}]({AIH_URL})"],
            ],
            caption="Primary artefacts",
            number=53, widths=[4.2, 9.0], first_col_bold=True),
        p("All links were verified at the time of submission. Free-tier Render services sleep "
          "after inactivity, so the first request to the API or AI service may take a short "
          "while to respond; subsequent requests are immediate.", style="body"),
        spacer_block(),
        p("**End of report.** Prepared during the Software Engineering Internship at RICOZ "
          "INNOVATION.", style="body"),
    ]


GH_URL = "https://github.com/sangamsingh18/tender-copilot"
APP_URL = "https://tender-copilot-woad.vercel.app"
ADMIN_URL = "https://tender-copilot-woad.vercel.app/admin"
API_URL = "https://tender-copilot-api-21uz.onrender.com"
HEALTH_URL = "https://tender-copilot-api-21uz.onrender.com/api/health"
AIH_URL = "https://tender-copilot-ai.onrender.com/health"


def spacer_block():
    return spacer(10)
