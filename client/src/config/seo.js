import { guides } from '../data/guides.js';

export const SITE_URL = 'https://www.bidquiver.cv';
export const SITE_NAME = 'BidQuiver';
export const OG_IMAGE = SITE_URL + '/bidquiver-share.png';
export const OG_ALT = 'BidQuiver — AI tender and bid management software';

export const PUBLIC_ROUTES_SEO = [
  ['/', 'Home', 'BidQuiver | AI Tender & Bid Management Software',
    'Review PDF and DOCX tenders with AI, trace requirements to source pages, check company evidence and prepare bid proposals for approval with BidQuiver.'],
  ['/features', 'Features', 'Tender Document Analysis & Compliance Tools | BidQuiver',
    'Explore PDF and DOCX analysis, cited AI answers, compliance checks, risk assessment and version history for tender responses.'],
  ['/solutions', 'Solutions', 'Tender Management for Contractors & IT Teams | BidQuiver',
    'See how government contractors, construction firms and IT providers can check tender eligibility, assess delivery risks and prepare RFP responses.'],
  ['/how-it-works', 'How it works', 'How to Prepare a Tender Response in BidQuiver',
    'Follow a tender from upload through requirement extraction, compliance review, proposal drafting, approval and export.'],
  ['/pricing', 'Pricing', 'Bid Management Software Plans & Pricing | BidQuiver',
    'Compare Starter, Professional and Enterprise plans for tender review and bid preparation. Check available monthly and annual pricing before checkout.'],
  ['/faq', 'FAQ', 'Tender Software FAQ | Files, AI & Access | BidQuiver',
    'Get answers about supported tender files, scanned pages, AI citations, bid approvals, financial calculations and account access.'],
  ...guides.map(g => [g.path, g.label, g.label + ' | BidQuiver', g.summary]),
].map(([path, label, title, description]) => ({ path, label, title, description }));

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
  const path = pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const page = PUBLIC_ROUTES_SEO.find(route => route.path === path);
  if (page) return { ...page, canonical: SITE_URL + path, robots: 'index, follow' };
  if (Object.hasOwn(AUTH_ROUTE_META, path)) return { ...AUTH_ROUTE_META[path], canonical: null };
  const workspace = /^\/(dashboard|tenders|bids|documents|notes|analytics|settings|company|profile|admin|workspace)(\/|$)/.test(path);
  return { ...PRIVATE_ROUTE_META, canonical: null, title: workspace ? PRIVATE_ROUTE_META.title : 'Page not found | BidQuiver' };
}
