import { Router } from 'express';
import { dbState } from '../config/db.js';
import { env } from '../config/env.js';
import { asyncHandler } from '../utils/async-handler.js';

const router = Router();

let aiCache = { value: 'unknown', checkedAt: 0 };
const AI_CACHE_MS = 10_000;

async function checkAiService() {
  if (Date.now() - aiCache.checkedAt < AI_CACHE_MS) return aiCache.value;
  let value = 'unreachable';
  try {
    const response = await fetch(`${env.aiServiceUrl.replace(/\/$/, '')}/health`, {
      signal: AbortSignal.timeout(1500),
    });
    value = response.ok ? 'ok' : `error ${response.status}`;
  } catch {
    value = 'unreachable';
  }
  aiCache = { value, checkedAt: Date.now() };
  return value;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const aiService = await checkAiService();
    const healthy = dbState.connected;

    res.status(healthy ? 200 : 503).json({
      status: healthy ? 'ok' : 'degraded',
      service: 'server',
      environment: env.nodeEnv,
      database: dbState.connected ? 'connected' : 'disconnected',
      databaseError: env.isProduction ? null : dbState.lastError,
      aiService,
      auth: {
        mode: 'local',
        devMode: env.authDevMode,
      },
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  })
);

export default router;
