import { webhook } from './services/payment/payment.webhook.js';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { requireDatabase } from './middleware/require-db.js';
import adminRoutes from './routes/admin.routes.js';
import authRoutes from './routes/auth.routes.js';
import billingRoutes from './routes/billing.routes.js';
import {
  bidGenerationRouter,
  bidSectionRouter,
  tenderBidRouter,
} from './routes/bid.routes.js';
import chatRoutes from './routes/chat.routes.js';
import companyRoutes from './routes/company.routes.js';
import {
  complianceAssessmentRouter,
  complianceRequirementRouter,
  tenderComplianceRouter,
} from './routes/compliance.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import { documentsRouter } from './routes/documents.routes.js';
import healthRoutes from './routes/health.routes.js';
import notesRoutes from './routes/notes.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';
import profileRoutes, { avatarPublicRouter } from './routes/profile.routes.js';
import searchRoutes from './routes/search.routes.js';
import { riskAssessmentRouter, riskRouter, tenderRiskRouter } from './routes/risk.routes.js';
import tenderRoutes from './routes/tenders.routes.js';

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / non-browser requests (health checks, server-to-server)
      if (!origin) return callback(null, true);
      const normalized = origin.replace(/\/+$/, '');
      if (env.clientUrls.includes(normalized)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);
app.post('/api/billing/webhook', requireDatabase, express.raw({type:'application/json',limit:'256kb'}), webhook);
app.use(express.json({ limit: '1mb' }));

// Health stays reachable so the UI and container probes can report a bad DB.
app.use('/api/health', healthRoutes);

app.use('/api/avatars', requireDatabase, avatarPublicRouter);
app.use('/api', requireDatabase);
app.use('/api/auth', authRoutes);
app.use('/api/tenders', tenderRiskRouter);
app.use('/api/tenders', tenderComplianceRouter);
app.use('/api/tenders', tenderBidRouter);
app.use('/api/tenders', tenderRoutes);
app.use('/api/risk-assessments', riskAssessmentRouter);
app.use('/api/risks', riskRouter);
app.use('/api/compliance-assessments', complianceAssessmentRouter);
app.use('/api/compliance-requirements', complianceRequirementRouter);
app.use('/api/company-profiles', companyRoutes);
app.use('/api/bid-generations', bidGenerationRouter);
app.use('/api/bid-sections', bidSectionRouter);
app.use('/api/documents', documentsRouter);
app.use('/api/chat', chatRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/billing', billingRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/search', searchRoutes);

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error('[error]', req.method, req.route?.path, status, err.name);
  const payload = {
    error: status >= 500 ? 'Internal server error' : err.message,
  };
  if (status < 500 && err.details !== undefined) payload.details = err.details;
  res.status(status).json(payload);
});

export default app;
