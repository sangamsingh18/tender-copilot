import { Building, Building2, Briefcase, Landmark, Users } from 'lucide-react';

export const SOLUTIONS = [
  {
    key: 'sme',
    icon: Building,
    name: 'Small and medium businesses',
    tagline: 'Compete for larger contracts without a proposal department.',
    summary:
      'A small team can answer a professional RFP with a consistent structure, because the platform holds the company evidence and the proposal scaffold.',
    challenges: [
      'No dedicated bid writer',
      'Evidence scattered across shared drives',
      'Limited time between publication and deadline',
    ],
    outcomes: [
      'Reuse a governed company knowledge base',
      'Start from a complete 16-section structure',
      'See eligibility gaps before writing',
    ],
  },
  {
    key: 'enterprise',
    icon: Building2,
    name: 'Enterprise organisations',
    tagline: 'Consistent quality across business units and regions.',
    summary:
      'Standardise how every team responds: the same requirement model, the same approval gates, the same export format, with role-based access throughout.',
    challenges: [
      'Inconsistent proposal quality between teams',
      'Approval decisions lost in email threads',
      'No reliable audit trail for submissions',
    ],
    outcomes: [
      'One enforced bid lifecycle',
      'Recorded approvals with locked versions',
      'Audit logging on sensitive actions',
    ],
  },
  {
    key: 'government',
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
    key: 'business-development',
    icon: Briefcase,
    name: 'Business development teams',
    tagline: 'Qualify faster and spend effort where it can be won.',
    summary:
      'Risk and compliance assessment arrive before drafting, so go/no-go conversations are based on the document rather than a skim.',
    challenges: [
      'Too many opportunities, too little triage time',
      'Late discovery of disqualifying clauses',
      'Pipeline visibility split across spreadsheets',
    ],
    outcomes: [
      'Risk and compliance before commitment',
      'Pipeline value and deadlines in one view',
      'Bid status visible across the workspace',
    ],
  },
  {
    key: 'proposal-teams',
    icon: Users,
    name: 'Tender and proposal teams',
    tagline: 'Run the response as a controlled project.',
    summary:
      'Section-level ownership, review states and version comparison replace the document-version chaos of shared folders.',
    challenges: [
      'Conflicting document versions',
      'Unclear ownership of sections',
      'Last-minute overrides of approved text',
    ],
    outcomes: [
      'Per-section review states',
      'Version history with comparison',
      'Approval locking that protects approved text',
    ],
  },
];
