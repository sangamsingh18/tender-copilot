/**
 * Semantic chart palette. Values resolve from CSS variables so light and dark
 * themes each keep accessible contrast.
 */
export const CHART_COLORS = {
  primary: 'rgb(var(--chart-1))',
  secondary: 'rgb(var(--chart-2))',
  positive: 'rgb(var(--chart-3))',
  warning: 'rgb(var(--chart-4))',
  negative: 'rgb(var(--chart-5))',
  ai: 'rgb(var(--chart-6))',
  deadline: 'rgb(var(--chart-7))',
  teal: 'rgb(var(--chart-8))',
  neutral: 'rgb(var(--chart-9))',
  comparison: 'rgb(var(--chart-10))',
};

export const STATUS_COLORS = {
  draft: 'rgb(var(--chart-9))',
  submitted: 'rgb(var(--chart-2))',
  processing: 'rgb(var(--chart-4))',
  under_review: 'rgb(var(--chart-6))',
  won: 'rgb(var(--chart-3))',
  lost: 'rgb(var(--chart-5))',
  archived: 'rgb(var(--chart-10))',
  generating: 'rgb(var(--chart-2))',
  generated: 'rgb(var(--chart-6))',
  approved: 'rgb(var(--chart-3))',
  ready_for_export: 'rgb(var(--chart-8))',
  generation_failed: 'rgb(var(--chart-5))',
  needs_information: 'rgb(var(--chart-4))',
  rejected: 'rgb(var(--chart-5))',
};
