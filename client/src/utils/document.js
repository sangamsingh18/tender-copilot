export const SECTION_LABELS = {
  executive_summary: 'Executive summary',
  scope_of_work: 'Scope of work',
  eligibility_criteria: 'Eligibility criteria',
  technical_specifications: 'Technical specifications',
  financial_requirements: 'Financial requirements',
  submission_requirements: 'Submission requirements',
  important_deadlines: 'Important deadlines',
  terms_and_conditions: 'Terms and conditions',
  penalty_clauses: 'Penalty clauses',
  payment_terms: 'Payment terms',
  warranty_requirements: 'Warranty requirements',
  evaluation_criteria: 'Evaluation criteria',
  annexes: 'Annexes',
  other: 'Other',
};

export const SECTION_TONES = {
  executive_summary: 'info',
  scope_of_work: 'teal',
  eligibility_criteria: 'warning',
  technical_specifications: 'teal',
  financial_requirements: 'success',
  submission_requirements: 'info',
  important_deadlines: 'danger',
  terms_and_conditions: 'neutral',
  penalty_clauses: 'danger',
  payment_terms: 'success',
  warranty_requirements: 'warning',
  evaluation_criteria: 'info',
  annexes: 'neutral',
  other: 'neutral',
};

export const CATEGORY_TONES = {
  Eligibility: 'info',
  Technical: 'teal',
  Financial: 'success',
  Legal: 'danger',
  Documentation: 'neutral',
  Delivery: 'warning',
  Compliance: 'info',
  General: 'neutral',
};

export const REQUIREMENT_CATEGORIES = [
  'Eligibility',
  'Technical',
  'Financial',
  'Legal',
  'Documentation',
  'Delivery',
  'Compliance',
  'General',
];

export const MANDATORY_LABELS = {
  mandatory: 'Mandatory',
  optional: 'Optional',
  unspecified: 'Not stated',
};

export const MANDATORY_TONES = {
  mandatory: 'danger',
  optional: 'info',
  unspecified: 'neutral',
};

export const sectionLabel = (type) => SECTION_LABELS[type] || type || 'Section';

export const confidencePercent = (value) => `${Math.round((Number(value) || 0) * 100)}%`;

export const pageRange = (startPage, endPage) =>
  !startPage ? '—' : startPage === endPage ? `p. ${startPage}` : `p. ${startPage}–${endPage}`;
