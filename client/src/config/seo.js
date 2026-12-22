/**
 * Single source of truth for BidQuiver public route SEO metadata and site URL.
 * Canonical origin matches the verified production Vercel deployment.
 */
export const SITE_URL = 'https://tender-copilot-woad.vercel.app';
export const SITE_NAME = 'BidQuiver';
export const OG_IMAGE = `${SITE_URL}/og-image.png`;

export const DEFAULT_META = {
  title: 'BidQuiver | AI Tender Management & Bid Generation Software',
  description:
    'Bid Smarter. Win with Confidence. BidQuiver analyzes complex tenders, identifies compliance gaps, assesses risks, and generates competitive, evidence-backed proposals in one AI-powered workspace.',
  robots: 'index, follow',
  path: '/',
};

export const PUBLIC_ROUTES_SEO = [
  {
    path: '/',
    title: 'BidQuiver | AI Tender Management & Bid Generation Software',
    description:
      'Bid Smarter. Win with Confidence. BidQuiver analyzes complex tenders, identifies compliance gaps, assesses risks, and generates competitive, evidence-backed proposals in one AI-powered workspace.',
    changefreq: 'weekly',
    priority: '1.0',
  },
  {
    path: '/features',
    title: 'Features | BidQuiver AI Tender Intelligence Platform',
    description:
      'Explore BidQuiver capabilities: PDF and DOCX extraction, requirement mapping, cited RAG tender chat, compliance matrices, risk analysis, and approval-locked bid generation.',
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    path: '/solutions',
    title: 'Solutions | BidQuiver for Procurement & Bid Teams',
    description:
      'See how SMEs, enterprise organizations, government contractors, business development teams, and proposal managers use BidQuiver to run consistent, auditable tenders.',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/how-it-works',
    title: 'How It Works | BidQuiver Tender-to-Bid Workflow',
    description:
      'Walk through the BidQuiver workflow: upload tenders, extract requirements, assess risks, check compliance, generate grounded bids, review with approval locks, and export proposals.',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/pricing',
    title: 'Pricing | BidQuiver Plans & Capability Structure',
    description:
      'Compare BidQuiver Starter, Professional, and Enterprise capability tiers. Transparent deployment structure for tender management, compliance, risk, and bid governance.',
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    path: '/faq',
    title: 'FAQ | BidQuiver Documents, AI Grounding & Security',
    description:
      'Get straight answers on BidQuiver file processing, requirement extraction, evidence-grounded AI generation, bid approvals, decimal-safe financials, and role-based access.',
    changefreq: 'monthly',
    priority: '0.7',
  },
];

export const PRIVATE_ROUTE_META = {
  title: 'Workspace | BidQuiver',
  description: 'BidQuiver authenticated tender and bid management workspace.',
  robots: 'noindex, nofollow',
};

export const AUTH_ROUTE_META = {
  '/login': {
    title: 'Sign In | BidQuiver',
    description: 'Sign in to your BidQuiver tender intelligence and bid management workspace.',
    robots: 'noindex, nofollow',
  },
  '/register': {
    title: 'Create Account | BidQuiver',
    description: 'Create a BidQuiver workspace account to manage tenders and evidence-grounded bids.',
    robots: 'noindex, nofollow',
  },
  '/forgot-password': {
    title: 'Reset Password | BidQuiver',
    description: 'Request password reset assistance for your BidQuiver account.',
    robots: 'noindex, nofollow',
  },
  '/health': {
    title: 'System Status | BidQuiver',
    description: 'Operational diagnostics for the BidQuiver API, database, and AI service.',
    robots: 'noindex, nofollow',
  },
};

export function seoForPathname(pathname) {
  const normalized = pathname !== '/' ? pathname.replace(/\/+$/, '') : '/';
  const pub = PUBLIC_ROUTES_SEO.find((route) => route.path === normalized);
  if (pub) {
    return {
      ...pub,
      canonical: `${SITE_URL}${pub.path === '/' ? '/' : pub.path}`,
      robots: 'index, follow',
    };
  }
  const auth = AUTH_ROUTE_META[normalized];
  if (auth) {
    return {
      ...auth,
      canonical: `${SITE_URL}${normalized}`,
    };
  }
  return {
    ...PRIVATE_ROUTE_META,
    canonical: null,
  };
}
