import { env } from '../config/env.js';
import { httpError } from '../utils/http-error.js';

/**
 * Simple in-process fixed-window limiter for AI endpoints.
 *
 * Per user id, per minute. A shared cache (Redis) would be needed for multiple
 * API instances; this deployment runs a single Node process, and the limit is
 * deliberately conservative so one account cannot drain provider credits.
 */
const buckets = new Map();

export function userLimit(scope, limit) {
  const windows = new Map();
  setInterval(() => {
    for (const [key, entry] of windows) if (entry.until <= Date.now()) windows.delete(key);
  }, 60000).unref();
  return (req,res,next) => {
    const key = String(req.user._id);
    const now = Date.now();
    const current = windows.get(key);
    const entry = current?.until > now ? current : {until:now+60000,count:0};
    windows.set(key,entry);
    if (++entry.count > limit) {
      res.set('Retry-After',String(Math.ceil((entry.until-now)/1000)));
      return next(httpError(429, 'Too many ' + scope + ' requests. Try again shortly.'));
    }
    next();
  };
}

export function aiRateLimit(req, res, next) {
  const key = String(req.user?._id || req.ip || 'anonymous');
  const now = Date.now();
  const windowMs = 60_000;
  const limit = env.rag.rateLimitPerMinute;
  const bucket = buckets.get(key);

  if (!bucket || now - bucket.startedAt >= windowMs) {
    buckets.set(key, { startedAt: now, count: 1 });
    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', limit - 1);
    return next();
  }

  bucket.count += 1;
  const remaining = Math.max(0, limit - bucket.count);
  res.setHeader('X-RateLimit-Limit', limit);
  res.setHeader('X-RateLimit-Remaining', remaining);
  res.setHeader('X-RateLimit-Reset', Math.ceil((bucket.startedAt + windowMs) / 1000));

  if (bucket.count > limit) {
    const retryAfter = Math.ceil((bucket.startedAt + windowMs - now) / 1000);
    res.setHeader('Retry-After', retryAfter);
    return next(
      httpError(429, `Too many AI requests. Try again in ${retryAfter} second(s).`)
    );
  }
  return next();
}

/**
 * Risk assessments are expensive (dozens of retrieval probes + an LLM call), so
 * they get a tighter per-user budget than chat.
 */
const riskBuckets = new Map();

export function riskRateLimit(req, res, next) {
  const key = String(req.user?._id || req.ip || 'anonymous');
  const now = Date.now();
  const windowMs = 60_000;
  const limit = env.risk.rateLimitPerMinute;
  const bucket = riskBuckets.get(key);

  if (!bucket || now - bucket.startedAt >= windowMs) {
    riskBuckets.set(key, { startedAt: now, count: 1 });
    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', limit - 1);
    return next();
  }

  bucket.count += 1;
  res.setHeader('X-RateLimit-Limit', limit);
  res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - bucket.count));
  if (bucket.count > limit) {
    const retryAfter = Math.ceil((bucket.startedAt + windowMs - now) / 1000);
    res.setHeader('Retry-After', retryAfter);
    return next(
      httpError(429, `Too many risk assessment requests. Try again in ${retryAfter} second(s).`)
    );
  }
  return next();
}

/** Compliance runs are similarly expensive and share the same per-user budget shape. */
const complianceBuckets = new Map();

export function complianceRateLimit(req, res, next) {
  const key = String(req.user?._id || req.ip || 'anonymous');
  const now = Date.now();
  const windowMs = 60_000;
  const limit = env.compliance.rateLimitPerMinute;
  const bucket = complianceBuckets.get(key);

  if (!bucket || now - bucket.startedAt >= windowMs) {
    complianceBuckets.set(key, { startedAt: now, count: 1 });
    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', limit - 1);
    return next();
  }

  bucket.count += 1;
  res.setHeader('X-RateLimit-Limit', limit);
  res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - bucket.count));
  if (bucket.count > limit) {
    const retryAfter = Math.ceil((bucket.startedAt + windowMs - now) / 1000);
    res.setHeader('Retry-After', retryAfter);
    return next(
      httpError(429, `Too many compliance assessment requests. Try again in ${retryAfter} second(s).`)
    );
  }
  return next();
}

/** Bid generation is the most expensive run: evidence assembly plus optional LLM polish. */
const bidBuckets = new Map();

export function bidRateLimit(req, res, next) {
  const key = String(req.user?._id || req.ip || 'anonymous');
  const now = Date.now();
  const windowMs = 60_000;
  const limit = env.bid.rateLimitPerMinute;
  const bucket = bidBuckets.get(key);

  if (!bucket || now - bucket.startedAt >= windowMs) {
    bidBuckets.set(key, { startedAt: now, count: 1 });
    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', limit - 1);
    return next();
  }

  bucket.count += 1;
  res.setHeader('X-RateLimit-Limit', limit);
  res.setHeader('X-RateLimit-Remaining', Math.max(0, limit - bucket.count));
  if (bucket.count > limit) {
    const retryAfter = Math.ceil((bucket.startedAt + windowMs - now) / 1000);
    res.setHeader('Retry-After', retryAfter);
    return next(httpError(429, `Too many bid generation requests. Try again in ${retryAfter} second(s).`));
  }
  return next();
}

// Housekeeping so the maps cannot grow without bound in a long-running process.
setInterval(() => {
  const cutoff = Date.now() - 10 * 60_000;
  for (const [key, bucket] of buckets) {
    if (bucket.startedAt < cutoff) buckets.delete(key);
  }
  for (const [key, bucket] of riskBuckets) {
    if (bucket.startedAt < cutoff) riskBuckets.delete(key);
  }
  for (const [key, bucket] of complianceBuckets) {
    if (bucket.startedAt < cutoff) complianceBuckets.delete(key);
  }
  for (const [key, bucket] of bidBuckets) {
    if (bucket.startedAt < cutoff) bidBuckets.delete(key);
  }
}, 5 * 60_000).unref?.();
