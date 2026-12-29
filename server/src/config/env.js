import dotenv from 'dotenv';

dotenv.config();

const num = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const bool = (value) => /^(1|true|yes|on)$/i.test(String(value ?? '').trim());

const list = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

const originList = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const normalizeServiceUrl = (value, fallback) => {
  const raw = String(value || fallback).trim().replace(/\/+$/, '');
  if (!raw) return fallback;
  return /^https?:\/\//i.test(raw) ? raw : `http://${raw}`;
};

const nodeEnv = process.env.NODE_ENV || 'development';
if (nodeEnv === 'production' && (!process.env.AUTH_SESSION_SECRET?.trim() ||
    process.env.AUTH_SESSION_SECRET === 'tender-copilot-local-dev-secret')) {
  throw new Error('Set a private AUTH_SESSION_SECRET before starting production.');
}
export function allowedOrigins(raw, production) {
  const origins = new Set(originList(raw || (production ? '' : 'http://localhost:5173')));
  // The hosted frontend is also served on its stable Vercel production alias.
  // Keep custom installations and preview deployments isolated.
  if (production && origins.has('https://www.bidquiver.cv')) {
    origins.add('https://tender-copilot-woad.vercel.app');
  }
  return [...origins];
}

const clientUrls = allowedOrigins(process.env.CLIENT_URL, nodeEnv === 'production');

export const env = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  port: num(process.env.PORT, 5000),
  clientUrl: clientUrls[0] || 'http://localhost:5173',
  clientUrls,
  mongoUri: process.env.MONGODB_URI || '',
  aiServiceUrl: normalizeServiceUrl(process.env.AI_SERVICE_URL, 'http://localhost:8000'),
  uploadMaxMb: num(process.env.UPLOAD_MAX_MB, 25),
  maxUploadFiles: num(process.env.UPLOAD_MAX_FILES, 5),
  // Reserved addresses. Local sign-in uses the stored role only.
  adminEmails: list(process.env.ADMIN_EMAILS),
  // Local-only escape hatch that lets the automated suites use fixed test identities.
  // It can never be enabled in production (see below).
  authDevMode: bool(process.env.AUTH_DEV_MODE) && nodeEnv !== 'production',
  storage: {
    provider: (process.env.STORAGE_PROVIDER || 'local').toLowerCase(),
    // Relative to the server/ directory; ignored by non-local providers.
    localDir: process.env.STORAGE_LOCAL_DIR || 'storage/documents',
  },
  processing: {
    timeoutMs: num(process.env.AI_PROCESS_TIMEOUT_MS, 120_000),
    retries: Math.max(0, num(process.env.AI_PROCESS_RETRIES, 2)),
    apiKey: process.env.AI_SERVICE_API_KEY || '',
  },
  rag: {
    // Query/answer calls are bounded so a hung LLM cannot hold a request open.
    timeoutMs: num(process.env.AI_RAG_TIMEOUT_MS, 90_000),
    // Indexing embeds every chunk and can take minutes on a large tender.
    indexTimeoutMs: num(process.env.AI_INDEX_TIMEOUT_MS, 300_000),
    retries: Math.max(0, num(process.env.AI_RAG_RETRIES, 1)),
    defaultTopK: Math.min(25, Math.max(1, num(process.env.RAG_DEFAULT_TOP_K, 6))),
    // Per-user request budget for chat/search (requests per minute).
    rateLimitPerMinute: Math.max(1, num(process.env.CHAT_RATE_LIMIT_PER_MINUTE, 20)),
    maxConversationsPerUser: Math.max(1, num(process.env.MAX_CONVERSATIONS_PER_USER, 100)),
    maxMessagesPerConversation: Math.max(2, num(process.env.MAX_MESSAGES_PER_CONVERSATION, 500)),
  },
  risk: {
    // An assessment embeds retrieved evidence and optionally calls the LLM.
    timeoutMs: num(process.env.RISK_TIMEOUT_MS, 240_000),
    rateLimitPerMinute: Math.max(1, num(process.env.RISK_RATE_LIMIT_PER_MINUTE, 12)),
    // Historical versions are retained per tender; the oldest are pruned.
    maxVersions: Math.min(50, Math.max(3, num(process.env.RISK_MAX_VERSIONS, 20))),
    // Page text sent to the AI service for exact page attribution.
    maxPageChars: num(process.env.RISK_MAX_PAGE_CHARS, 3_000_000),
  },
  compliance: {
    // Compliance runs quote every requirement against page text and the bidder profile.
    timeoutMs: num(process.env.COMPLIANCE_TIMEOUT_MS, 300_000),
    rateLimitPerMinute: Math.max(1, num(process.env.COMPLIANCE_RATE_LIMIT_PER_MINUTE, 10)),
    maxVersions: Math.min(50, Math.max(3, num(process.env.COMPLIANCE_MAX_VERSIONS, 20))),
    maxPageChars: num(process.env.COMPLIANCE_MAX_PAGE_CHARS, 4_000_000),
  },
  bid: {
    // One generation embeds evidence and may polish several sections with the LLM.
    timeoutMs: num(process.env.BID_TIMEOUT_MS, 300_000),
    rateLimitPerMinute: Math.max(1, num(process.env.BID_RATE_LIMIT_PER_MINUTE, 8)),
    maxVersions: Math.min(50, Math.max(3, num(process.env.BID_MAX_VERSIONS, 20))),
    maxCompanyPageChars: num(process.env.BID_MAX_COMPANY_PAGE_CHARS, 400_000),
    maxTenderPageChars: num(process.env.BID_MAX_TENDER_PAGE_CHARS, 1_500_000),
    retries: Math.max(0, num(process.env.BID_RETRIES, 1)),
    maxCompanyProfiles: Math.min(20, Math.max(1, num(process.env.BID_MAX_COMPANY_PROFILES, 5))),
  },
  auth: {
    // Signs local session tokens. Set AUTH_SESSION_SECRET outside development.
    sessionSecret: process.env.AUTH_SESSION_SECRET || 'tender-copilot-local-dev-secret',
    tokenTtlDays: Math.max(1, Number(process.env.AUTH_TOKEN_TTL_DAYS) || 7),
  },
  billing: {
    mode: process.env.BILLING_MODE || 'test',
    liveEnabled: process.env.BILLING_LIVE_ENABLED === 'true',
    // Razorpay credentials. Leave empty to disable payments in this deployment.
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
    refundsEnabled: process.env.BILLING_REFUNDS_ENABLED === 'true',
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
    currency: process.env.RAZORPAY_CURRENCY || 'INR',
    // JSON map of plan key -> { monthly: amountInPaise, yearly: amountInPaise }.
    planPrices: process.env.BILLING_PLAN_PRICES || '',
  },
};

export const uploadMaxBytes = () => env.uploadMaxMb * 1024 * 1024;

