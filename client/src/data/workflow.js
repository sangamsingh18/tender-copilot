import {
  BadgeCheck,
  ClipboardCheck,
  FileSearch,
  FileUp,
  ListChecks,
  Send,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export const WORKFLOW = [
  {
    key: 'upload',
    step: '01',
    icon: FileUp,
    title: 'Upload the tender',
    summary: 'Bring the RFP, annexes and clarifications into one tender record.',
    detail:
      'Create the tender with its buyer, reference and deadline, then upload PDF or DOCX files. Files are validated, stored and queued for extraction.',
    guardrail: 'Files are stored server-side and scoped to their owner.',
  },
  {
    key: 'extract',
    step: '02',
    icon: FileSearch,
    title: 'Extract the text',
    summary: 'Every page becomes searchable, attributable text.',
    detail:
      'Extraction records page boundaries, detects scanned pages and reports quality so you know which parts of the document are reliable.',
    guardrail: 'Scanned pages are flagged, never invented.',
  },
  {
    key: 'requirements',
    step: '03',
    icon: ListChecks,
    title: 'Map requirements',
    summary: 'The document is reduced to the obligations you must answer.',
    detail:
      'Requirements are extracted, categorised and linked back to pages. Reviewers can correct anything the parser misread.',
    guardrail: 'Each requirement keeps its source page reference.',
  },
  {
    key: 'risk',
    step: '04',
    icon: ShieldAlert,
    title: 'Assess risk',
    summary: 'See severity, likelihood and the clauses that created them.',
    detail:
      'The risk assessment highlights contractual and delivery exposure with mitigation notes so pricing and qualification decisions are informed.',
    guardrail: 'Risks cite the text that triggered them.',
  },
  {
    key: 'compliance',
    step: '05',
    icon: BadgeCheck,
    title: 'Check compliance',
    summary: 'Decide whether to bid on evidence, not optimism.',
    detail:
      'A weighted matrix scores each requirement against the company knowledge base and reports eligibility with the gaps behind the verdict.',
    guardrail: 'Missing evidence is reported as a gap, not smoothed over.',
  },
  {
    key: 'generate',
    step: '06',
    icon: Sparkles,
    title: 'Generate the bid',
    summary: 'Sixteen sections drafted from your evidence.',
    detail:
      'The generator assembles each section from verified company facts and tender requirements, attaching citations and marking anything it cannot evidence.',
    guardrail: 'Unsupported claims become placeholders, never invented facts.',
  },
  {
    key: 'review',
    step: '07',
    icon: ClipboardCheck,
    title: 'Review and approve',
    summary: 'Humans decide; the system records it.',
    detail:
      'Reviewers approve, reject or request changes per section and for the bid as a whole. Approval locks the version and preserves it.',
    guardrail: 'Approval is explicit and locks editing.',
  },
  {
    key: 'export',
    step: '08',
    icon: Send,
    title: 'Export and submit',
    summary: 'Produce the submission package; submitting stays with you.',
    detail:
      'Export the approved bid to PDF, DOCX or JSON. Owner-scoped access and an audit entry accompany every download.',
    guardrail: 'The platform never submits a bid automatically.',
  },
];
