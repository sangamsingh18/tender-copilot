import {
  BadgeCheck,
  BookOpenCheck,
  Calculator,
  FileSearch,
  FileText,
  GitCompareArrows,
  ListChecks,
  MessageSquareText,
  Quote,
  ScanText,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';

/**
 * Each entry describes a capability implemented in this repository.
 * No performance claims, customer counts, or unverified benchmarks are implied.
 */
export const FEATURES = [
  {
    key: 'tender-analysis',
    icon: FileSearch,
    title: 'AI-powered document intelligence',
    summary: 'Parse complex RFPs and see what they demand before committing a bid team.',
    detail:
      'Uploaded tenders are parsed page by page, sectioned by heading, and indexed into structured text with page-level provenance so reviewers can trace every clause back to its source.',
    bullets: ['Page-level provenance', 'Section detection', 'Searchable extracted text'],
  },
  {
    key: 'document-processing',
    icon: ScanText,
    title: 'PDF and DOCX tender processing',
    summary: 'Validate, extract, and inspect PDF and DOCX files with quality status intact.',
    detail:
      'Documents are validated by file signature, stored securely server-side, and processed per file. Scanned pages are detected and flagged rather than silently treated as empty.',
    bullets: ['PDF and DOCX support', 'Scanned-page detection', 'Processing status per file'],
  },
  {
    key: 'requirements',
    icon: ListChecks,
    title: 'Tender requirement extraction',
    summary: 'Turn long tender prose into a structured checklist your team can review.',
    detail:
      'Obligations are extracted, categorized, and linked back to source pages so bid managers can inspect, correct, and track each requirement through compliance and drafting.',
    bullets: ['Category classification', 'Source page links', 'Reviewable requirement records'],
  },
  {
    key: 'tender-chat',
    icon: MessageSquareText,
    title: 'AI-powered tender chat',
    summary: 'Ask focused questions across tender documents and receive streamed responses.',
    detail:
      'Hybrid retrieval powered by ChromaDB finds relevant passages inside your indexed tender and streams grounded answers via Server-Sent Events without leaving the workspace.',
    bullets: ['Streaming SSE responses', 'Document and tender scope', 'Insufficient-evidence detection'],
  },
  {
    key: 'citations',
    icon: Quote,
    title: 'Evidence-grounded answers and citations',
    summary: 'Verify every claim against the document, page, and excerpt it came from.',
    detail:
      'Both tender chat responses and generated bid sections attach source references. When company facts are missing, explicit placeholders are inserted instead of invented statements.',
    bullets: ['Page and excerpt citations', 'Explicit placeholders', 'Untrusted-input isolation'],
  },
  {
    key: 'compliance',
    icon: BadgeCheck,
    title: 'Compliance analysis',
    summary: 'Score eligibility against your company records before investing drafting time.',
    detail:
      'A weighted compliance matrix compares each extracted requirement with your company knowledge base and reports compliant, partial, non-compliant, or not-verifiable results with gap notes.',
    bullets: ['Weighted scoring', 'Eligibility verdict', 'Gap explanations'],
  },
  {
    key: 'risk',
    icon: ShieldAlert,
    title: 'Tender risk assessment',
    summary: 'Surface contractual, financial, and delivery risks early in qualification.',
    detail:
      'Clause-level detectors and grounded enrichment highlight risk severity, likelihood, category, and mitigation notes alongside the source text that triggered each finding.',
    bullets: ['Severity and likelihood', 'Mitigation notes', 'Clause provenance'],
  },
  {
    key: 'bid-generation',
    icon: FileText,
    title: 'AI-assisted bid generation',
    summary: 'Generate a consistent 16-section proposal grounded in your evidence base.',
    detail:
      'Deterministic generation produces a structured draft without requiring an external LLM. When a provider key is configured, an optional polish pass runs only when grounding checks pass.',
    bullets: ['16-section taxonomy', 'Deterministic baseline', 'Optional LLM polish'],
  },
  {
    key: 'versions',
    icon: GitCompareArrows,
    title: 'Bid editing and version history',
    summary: 'Edit sections safely, compare revisions, and lock approved versions.',
    detail:
      'Reviewers can edit sections, submit for review, approve with edit locking, compare two revision snapshots side by side, and restore earlier versions with confirmation.',
    bullets: ['Revision snapshots', 'Section comparison', 'Approval locking'],
  },
  {
    key: 'knowledge-base',
    icon: BookOpenCheck,
    title: 'Company knowledge management',
    summary: 'Store company credentials, past projects, and supporting documents together.',
    detail:
      'Structured profile fields, certifications, project history, and uploaded evidence files power both compliance verification and grounded bid drafting.',
    bullets: ['Structured company profile', 'Evidence library', 'Reusable across tenders'],
  },
  {
    key: 'financial',
    icon: Calculator,
    title: 'Financial bid preparation',
    summary: 'Build itemized commercial schedules with server-side decimal arithmetic.',
    detail:
      'Line quantities, unit prices, tax rates, subtotals, and grand totals are calculated authoritatively on the server in decimal minor units with half-up rounding.',
    bullets: ['Decimal-safe totals', 'Per-line tax calculation', 'PDF, DOCX, and JSON export'],
  },
  {
    key: 'governance',
    icon: ShieldCheck,
    title: 'Role-based administration and audit visibility',
    summary: 'Enforce workspace access boundaries and track every significant action.',
    detail:
      'Administrator tools provide user management, tender monitoring, indexing visibility, configurable risk and compliance weights, and recorded activity logs enforced by the API.',
    bullets: ['API-enforced RBAC', 'Activity and audit logs', 'Configurable scoring weights'],
  },
];

export const FEATURE_MAP = Object.fromEntries(FEATURES.map((feature) => [feature.key, feature]));
