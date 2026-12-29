export const pricingNotice = config => config && !config.configured
  ? 'Checkout is currently unavailable. Do not scan a QR code or send money.'
  : config?.mode === 'live'
  ? 'Automatic monthly payments for up to 12 months. Cancel in Billing. Workspace permissions remain unchanged.'
  : !config ? 'Monthly plans' : 'Monthly plans · Test mode only. No real charges. Workspace permissions remain unchanged.';

export function money(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency,minimumFractionDigits:0 }).format(amount / 100);
}

export function priceFor(config, plan, cycle) {
  const amount = config?.prices?.[plan.key]?.[cycle];
  return amount ? money(amount, config.currency) : cycle === 'monthly' ? plan.price : 'Unavailable';
}

export const PLANS = [
  {
    key: 'starter',
    name: 'Starter',
    tagline: 'For a single bid team finding its rhythm.',
    price: '₹499',
    priceNote: 'Per month',
    highlight: false,
    features: [
      'Tender workspace with document extraction',
      'Requirement extraction and review',
      'Company knowledge base',
      'Deterministic bid generation (16 sections)',
      'PDF and JSON export',
    ],
    cta: { label: 'Create an account', to: '/register' },
  },
  {
    key: 'professional',
    name: 'Professional',
    tagline: 'For teams running several live bids at once.',
    price: '₹999',
    priceNote: 'Per month',
    highlight: true,
    features: [
      'Everything in Starter',
      'Compliance matrix with eligibility verdict',
      'Risk assessment with mitigation notes',
      'Financial proposal builder (decimal-safe)',
      'Reviewer workflow with approval locking',
      'Version history and comparison',
      'DOCX export',
    ],
    cta: { label: 'Create an account', to: '/register' },
  },
  {
    key: 'enterprise',
    name: 'Enterprise',
    tagline: 'For organisations that need governance across teams.',
    price: '₹1,999',
    priceNote: 'Per month',
    features: [
      'Everything in Professional',
      'Administrator monitoring and user management',
      'Activity and audit log access',
      'Configurable risk and compliance weighting',
      'Deployment-level AI provider configuration',
      'Workspace analytics across the account',
    ],
    cta: { label: 'Talk to your administrator', to: '/login' },
  },
];

export const CAPABILITY_MATRIX = [
  { capability: 'Tender and document management', starter: true, professional: true, enterprise: true },
  { capability: 'Requirement extraction', starter: true, professional: true, enterprise: true },
  { capability: 'Company knowledge base', starter: true, professional: true, enterprise: true },
  { capability: 'Bid generation (16 sections)', starter: true, professional: true, enterprise: true },
  { capability: 'Compliance assessment', starter: false, professional: true, enterprise: true },
  { capability: 'Risk assessment', starter: false, professional: true, enterprise: true },
  { capability: 'Financial proposal builder', starter: false, professional: true, enterprise: true },
  { capability: 'Reviewer workflow and approval lock', starter: false, professional: true, enterprise: true },
  { capability: 'Version history and comparison', starter: false, professional: true, enterprise: true },
  { capability: 'DOCX export', starter: false, professional: true, enterprise: true },
  { capability: 'Admin monitoring and user management', starter: false, professional: false, enterprise: true },
  { capability: 'Configurable scoring weights', starter: false, professional: false, enterprise: true },
];
