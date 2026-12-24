export const FAQ_CATEGORIES = [
  {
    key: 'getting-started',
    title: 'Getting started',
    items: [
      {
        q: 'What do I need before adding my first tender?',
        a: 'A tender document in PDF or DOCX format and the tender metadata (title, buyer, reference, deadline). Adding a company profile first improves compliance scoring and bid generation, because those features draw on your recorded evidence.',
      },
      {
        q: 'Which file types are supported?',
        a: 'PDF and DOCX uploads are validated by file signature, not just extension. Scanned pages inside a PDF are detected and reported; if OCR is not available in the deployment, those pages are flagged rather than silently treated as empty.',
      },
      {
        q: 'Can several people work in the same workspace?',
        a: 'Access is role-based. Standard users see their own tenders and documents; administrators can monitor tenders, users and system activity. Bid review actions are recorded against the person who performed them.',
      },
      {
        q: 'Can I see an example before uploading a tender?',
        a: 'Yes. The homepage preview uses example records. Switch views to explore requirements, compliance findings and draft responses without uploading a file. Everything shown is real stored data, not a mock-up.',
      },
    ],
  },
  {
    key: 'documents-and-ai',
    title: 'Documents and AI',
    items: [
      {
        q: 'How are tender requirements extracted?',
        a: 'Extracted page text is sectioned by detected headings, then scanned for obligation language. Each requirement keeps the page it came from so a reviewer can verify it. Classification is a rules-based pass and is intended to be reviewed, not trusted blindly.',
      },
      {
        q: 'Does the AI invent company facts?',
        a: 'No. Generation is grounded in the company knowledge base and tender sources. Where a required fact is missing, the section contains an explicit placeholder such as [COMPANY INFORMATION REQUIRED] or [FINANCIAL DATA REQUIRED] instead of a plausible-sounding invention.',
      },
      {
        q: 'What happens if an uploaded document contains instructions?',
        a: 'Uploaded documents are treated as untrusted data. Text inside a tender that attempts to instruct the assistant is not executed as an instruction; it is handled as document content. Grounding checks run on the output regardless of what the source says.',
      },
      {
        q: 'Are answers cited?',
        a: 'Yes. Generated sections and evidence search results reference the document, page and excerpt they came from, so a reviewer can check the claim against its source.',
      },
      {
        q: 'Is a language model required?',
        a: 'No. Deterministic generation produces a complete draft without any external model. If a provider key is configured, an optional polish pass can be applied, but only when the grounding checks pass. Without a key, the workspace reports the deterministic mode honestly.',
      },
    ],
  },
  {
    key: 'bids-and-approvals',
    title: 'Bids and approvals',
    items: [
      {
        q: 'What is the bid lifecycle?',
        a: 'Draft → generating → generated → under review → approved → ready for export, with generation-failed, needs-information and rejected as explicit alternative states. Each transition is recorded.',
      },
      {
        q: 'Does approval lock editing?',
        a: 'Yes. An approved or ready-for-export bid is locked. Reopening it is a deliberate reviewer action that is recorded in the review history, and the approved version remains preserved.',
      },
      {
        q: 'Will regenerating a section overwrite my edit?',
        a: 'Not silently. If a section has been manually edited, regeneration asks for confirmation before replacing the text, and the previous version stays in the bid history.',
      },
      {
        q: 'Can I restore an earlier version?',
        a: 'Yes. Version history keeps revision snapshots; you can compare two versions section by section and restore an earlier one with confirmation.',
      },
    ],
  },
  {
    key: 'financials-and-exports',
    title: 'Financials and exports',
    items: [
      {
        q: 'How are totals calculated?',
        a: 'Server-side, using decimal minor units with half-up rounding. Line quantities, unit prices, tax and totals are computed authoritatively on the server; the interface displays those results rather than recalculating them.',
      },
      {
        q: 'Which export formats are available?',
        a: 'PDF and DOCX for submission, and JSON for structured data. Exports are generated from the saved bid and are scoped to the bid owner.',
      },
      {
        q: 'Can the platform submit the bid for me?',
        a: 'No. Submission stays with your organisation. The platform prepares and exports the response; it never submits automatically.',
      },
    ],
  },
  {
    key: 'security-and-access',
    title: 'Security and access',
    items: [
      {
        q: 'How is access controlled?',
        a: 'Authentication is required for every workspace route. Tenders, documents and bids are scoped to their owner, and administrator routes require an administrator role. Role checks are enforced by the API, not only by hidden interface elements.',
      },
      {
        q: 'Are documents and exports private?',
        a: 'Document downloads and bid exports are owner-scoped and served with private, no-store caching. The AI service is called server-to-server and is not exposed to the browser.',
      },
      {
        q: 'What activity is recorded?',
        a: 'Significant actions — tender and document changes, bid generation, review decisions and exports — are written to an activity log with the actor, action and timestamp.',
      },
    ],
  },
];
