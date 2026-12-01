import {
  BadgeCheck,
  BookOpenCheck,
  Calculator,
  ClipboardCheck,
  FileSearch,
  FileStack,
  FileText,
  GitCompareArrows,
  ListChecks,
  ScanText,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

/**
 * Each entry describes capability that exists in this repository.
 * No performance claims, customer counts or benchmarks are implied.
 */
export const FEATURES = [
  {
    key: 'tender-analysis',
    icon: FileSearch,
    title: 'AI tender analysis',
    summary: 'Read a complete RFP and see what it actually demands before you commit a team.',
    detail:
      'Uploaded tenders are parsed page by page, sectioned by heading, and turned into a structured set of requirements with page-level provenance. You can trace every extracted obligation back to the exact page it came from.',
    bullets: ['Page-level provenance', 'Section detection', 'Searchable extracted text'],
  },
  {
    key: 'knowledge-base',
    icon: BookOpenCheck,
    title: 'Company knowledge base',
    summary: 'Keep the evidence your bids depend on in one governed place.',
    detail:
      'Company profile fields, certifications, project experience, personnel and supporting documents live in a single knowledge base. Bid generation draws only from what you have actually recorded.',
    bullets: ['Structured company profile', 'Evidence documents', 'Searchable citations'],
  },
  {
    key: 'document-processing',
    icon: ScanText,
    title: 'Intelligent document processing',
    summary: 'PDF and DOCX files become usable, searchable text with metadata intact.',
    detail:
      'Documents are validated, stored, extracted and indexed. Scanned pages are detected and reported rather than silently skipped, so you know when a source needs attention.',
    bullets: ['PDF and DOCX support', 'Scanned-page detection', 'Processing status per file'],
  },
  {
    key: 'requirements',
    icon: ListChecks,
    title: 'Requirement extraction',
    summary: 'Turn prose into a checklist your team can actually work through.',
    detail:
      'Requirements are classified by category and linked to their source pages. Each one can be reviewed, corrected and tracked through to a response.',
    bullets: ['Category classification', 'Source page links', 'Reviewable records'],
  },
  {
    key: 'bid-generation',
    icon: Sparkles,
    title: 'AI-powered bid generation',
    summary: 'Draft a complete response grounded in your own evidence — never invented facts.',
    detail:
      'Generation is deterministic by default and can use an optional language-model polish only when grounding checks pass. Missing company facts become explicit placeholders instead of plausible fiction.',
    bullets: ['Evidence-grounded sections', 'Explicit placeholders', 'Optional LLM polish'],
  },
  {
    key: 'proposal-builder',
    icon: FileText,
    title: '16-section proposal builder',
    summary: 'A consistent proposal structure for every tender, from summary to declaration.',
    detail:
      'Each bid is organised into the same sixteen professional sections, with completeness, word counts and evidence references tracked per section.',
    bullets: ['Fixed professional taxonomy', 'Per-section completeness', 'Word and evidence counts'],
  },
  {
    key: 'compliance',
    icon: BadgeCheck,
    title: 'Compliance mapping',
    summary: 'Know whether you are eligible before you spend a week writing.',
    detail:
      'A weighted compliance assessment scores each requirement against your company evidence and reports an overall verdict with the specific gaps that produced it.',
    bullets: ['Weighted scoring', 'Eligibility verdict', 'Gap explanations'],
  },
  {
    key: 'risk',
    icon: ShieldAlert,
    title: 'Risk assessment',
    summary: 'Surface contractual, financial and delivery risk while there is still time to price it.',
    detail:
      'Risks are identified from the tender text and ranked by severity and likelihood, with mitigation notes and the pages that triggered them.',
    bullets: ['Severity and likelihood', 'Mitigation notes', 'Source references'],
  },
  {
    key: 'financial',
    icon: Calculator,
    title: 'Financial proposal builder',
    summary: 'Price the bid with arithmetic that survives an audit.',
    detail:
      'Line items, quantities, unit prices, tax and totals are computed server-side using decimal minor units — no floating-point rounding drift in the numbers you submit.',
    bullets: ['Decimal-safe totals', 'Per-line tax', 'Currency formatting'],
  },
  {
    key: 'review',
    icon: ClipboardCheck,
    title: 'Reviewer workflow',
    summary: 'Draft, review and approve with an explicit, recorded decision at every step.',
    detail:
      'Sections and whole bids move through a defined lifecycle. Approval locks editing and creates a preserved version; reopening is a deliberate, logged action.',
    bullets: ['Section and bid review', 'Approval locking', 'Recorded decisions'],
  },
  {
    key: 'versions',
    icon: GitCompareArrows,
    title: 'Version management',
    summary: 'Compare two drafts and see exactly what changed, section by section.',
    detail:
      'Every meaningful save writes a snapshot. You can compare revisions, restore a previous version and identify which one was approved.',
    bullets: ['Revision snapshots', 'Section comparison', 'Approved-version markers'],
  },
  {
    key: 'exports',
    icon: FileStack,
    title: 'PDF, DOCX and JSON export',
    summary: 'Hand over a submission-ready document without reformatting anything.',
    detail:
      'Exports are generated server-side from the saved bid, scoped to the owner, and recorded in the audit trail. JSON export keeps the structured data intact.',
    bullets: ['PDF and DOCX', 'Structured JSON', 'Owner-scoped access'],
  },
];

export const FEATURE_MAP = Object.fromEntries(FEATURES.map((feature) => [feature.key, feature]));
