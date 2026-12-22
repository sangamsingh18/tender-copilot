import { Briefcase, Building2, ClipboardList, HardHat, Landmark, Server } from 'lucide-react';

export const SOLUTIONS = [
  {
    key: 'government-contractors',
    icon: Landmark,
    name: 'Government contractors',
    tagline: 'Demonstrate compliance with traceable evidence.',
    summary:
      'Public-sector tenders punish unsupported claims. Every generated statement carries a citation or an explicit placeholder for missing information.',
    challenges: [
      'Strict eligibility and certificate requirements',
      'Mandatory response structures',
      'Scrutiny of every stated capability',
    ],
    outcomes: [
      'Requirement-by-requirement compliance matrix',
      'Citations to company documents',
      'Placeholders instead of fabricated facts',
    ],
  },
  {
    key: 'infrastructure',
    icon: Building2,
    name: 'Infrastructure companies',
    tagline: 'Control contractual exposure on long delivery programmes.',
    summary:
      'Large infrastructure bids hide delivery and payment risk in annexes. BidQuiver surfaces those clauses beside the source page before pricing is committed.',
    challenges: [
      'Complex annexes and special conditions',
      'Liquidated damages and payment terms buried in appendices',
      'Multiple evaluators and version conflicts',
    ],
    outcomes: [
      'Clause-level risk findings with source pages',
      'Version history with section comparison',
      'Approval locking before export',
    ],
  },
  {
    key: 'construction',
    icon: HardHat,
    name: 'Construction businesses',
    tagline: 'Turn project history into evidence-backed proposals.',
    summary:
      'Project records, credentials and method statements live in one knowledge base, so every generated section cites recorded evidence instead of generic wording.',
    challenges: [
      'Evidence scattered across project folders',
      'Tight deadlines between publication and site visit',
      'Inconsistent proposal quality between estimators',
    ],
    outcomes: [
      'Reusable company knowledge base',
      'Consistent 16-section proposal scaffold',
      'Decimal-safe pricing schedules',
    ],
  },
  {
    key: 'it-service-providers',
    icon: Server,
    name: 'IT service providers',
    tagline: 'Answer technical and security requirements with citations.',
    summary:
      'Technical compliance matrices compare each obligation with your recorded certifications and capabilities, and flag anything your evidence does not cover.',
    challenges: [
      'Long technical requirement schedules',
      'Security and governance evidence requests',
      'Repeated questions across similar tenders',
    ],
    outcomes: [
      'Weighted compliance scoring with gap notes',
      'Evidence library linked to citations',
      'Streamed AI answers scoped to the tender',
    ],
  },
  {
    key: 'procurement-teams',
    icon: ClipboardList,
    name: 'Enterprise procurement teams',
    tagline: 'Run structured, auditable tender workflows.',
    summary:
      'Role-based access, recorded review decisions and an activity log give procurement a clear record of who changed what and when.',
    challenges: [
      'Approval decisions lost in email threads',
      'No reliable audit trail for submissions',
      'Unclear ownership of sections and reviews',
    ],
    outcomes: [
      'Recorded approvals with locked versions',
      'Activity logging on sensitive actions',
      'Administrator monitoring and user management',
    ],
  },
  {
    key: 'enterprise-bid-managers',
    icon: Briefcase,
    name: 'Bid management professionals',
    tagline: 'Consistent quality across business units and regions.',
    summary:
      'Standardise how every team responds: the same requirement model, the same approval gates, the same export format, with role-based access throughout.',
    challenges: [
      'Inconsistent proposal quality between teams',
      'Pipeline visibility split across spreadsheets',
      'Late discovery of disqualifying clauses',
    ],
    outcomes: [
      'One enforced bid lifecycle',
      'Workspace analytics and KPI overview',
      'PDF, DOCX and JSON export from approved bids',
    ],
  },
];
