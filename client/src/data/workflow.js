import {
  BadgeCheck,
  ClipboardCheck,
  FileSearch,
  FileUp,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export const WORKFLOW = [
  {
    key: 'upload',
    step: '01',
    icon: FileUp,
    title: 'Upload Tender',
    summary: 'Bring the RFP, annexes and clarifications into one tender record.',
    detail:
      'Create the tender with its buyer, reference and deadline, then upload PDF or DOCX files. Files are validated, stored and queued for extraction.',
    guardrail: 'Files are stored server-side and scoped to their owner.',
  },
  {
    key: 'extract',
    step: '02',
    icon: FileSearch,
    title: 'Extract Requirements',
    summary: 'Every page becomes searchable, attributable text and obligations.',
    detail:
      'Extraction records page boundaries, detects scanned pages and reports quality. Obligations are then extracted, categorised and linked back to their source pages for review.',
    guardrail: 'Scanned pages are flagged, never invented. Each requirement keeps its page reference.',
  },
  {
    key: 'risk',
    step: '03',
    icon: ShieldAlert,
    title: 'Analyze Risks',
    summary: 'See severity, likelihood and the clauses that created them.',
    detail:
      'Clause-level detectors and grounded enrichment highlight contractual, financial and delivery exposure with mitigation notes beside the source text.',
    guardrail: 'Risks cite the text that triggered them.',
  },
  {
    key: 'compliance',
    step: '04',
    icon: BadgeCheck,
    title: 'Check Compliance',
    summary: 'Decide whether to bid on evidence, not optimism.',
    detail:
      'A weighted matrix scores each requirement against the company knowledge base and reports eligibility with the gaps behind the verdict.',
    guardrail: 'Missing evidence is reported as a gap, not smoothed over.',
  },
  {
    key: 'generate',
    step: '05',
    icon: Sparkles,
    title: 'Generate Proposal',
    summary: 'Sixteen sections drafted from your recorded evidence.',
    detail:
      'The generator assembles each section from verified company facts and tender requirements, attaching citations and marking anything it cannot evidence.',
    guardrail: 'Unsupported claims become placeholders, never invented facts.',
  },
  {
    key: 'review',
    step: '06',
    icon: ClipboardCheck,
    title: 'Review and Approve',
    summary: 'Humans decide; the system records it and locks the version.',
    detail:
      'Reviewers approve, reject or request changes per section and for the bid as a whole. Approval locks the version and preserves revision snapshots for comparison.',
    guardrail: 'Approval is explicit and locks editing until deliberately reopened.',
  },
  {
    key: 'export',
    step: '07',
    icon: Send,
    title: 'Export',
    summary: 'Produce the submission package; submitting stays with you.',
    detail:
      'Export the approved bid to PDF, DOCX or JSON. Owner-scoped access and an audit entry accompany every download.',
    guardrail: 'The platform never submits a bid automatically.',
  },
];
