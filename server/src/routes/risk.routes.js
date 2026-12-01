import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { riskRateLimit } from '../middleware/rate-limit.js';
import { buildRiskReportPdf } from '../services/risk-report.service.js';
import {
  getAssessment,
  getAssessmentHistory,
  getAssessmentReport,
  getLatestAssessment,
  listAssessmentRisks,
  retryAssessment,
  reviewRisk,
  startAssessment,
} from '../services/risk.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';

/** Mounted at /api/tenders — tender-scoped assessment entry points. */
export const tenderRiskRouter = Router();
tenderRiskRouter.use(requireAuth);

tenderRiskRouter.post(
  '/:id/risk-assessment',
  riskRateLimit,
  asyncHandler(async (req, res) => {
    const assessment = await startAssessment({ user: req.user, tenderId: req.params.id });
    res.status(202).json({ assessment: assessment.toPublicJSON() });
  })
);

tenderRiskRouter.get(
  '/:id/risk-assessment',
  asyncHandler(async (req, res) => {
    const result = await getLatestAssessment({
      user: req.user,
      tenderId: req.params.id,
      version: req.query.version,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

tenderRiskRouter.get(
  '/:id/risk-assessment/history',
  asyncHandler(async (req, res) => {
    const result = await getAssessmentHistory({
      user: req.user,
      tenderId: req.params.id,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

/** Mounted at /api/risk-assessments. */
export const riskAssessmentRouter = Router();
riskAssessmentRouter.use(requireAuth);

riskAssessmentRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await getAssessment({ user: req.user, assessmentId: req.params.id });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

riskAssessmentRouter.get(
  '/:id/risks',
  asyncHandler(async (req, res) => {
    const result = await listAssessmentRisks({
      user: req.user,
      assessmentId: req.params.id,
      severity: req.query.severity,
      category: req.query.category,
      reviewStatus: req.query.reviewStatus,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

riskAssessmentRouter.get(
  '/:id/report',
  asyncHandler(async (req, res) => {
    const report = await getAssessmentReport({ user: req.user, assessmentId: req.params.id });
    const format = String(req.query.format || 'json').toLowerCase();
    if (format !== 'pdf') {
      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({ report });
    }

    const pdf = await buildRiskReportPdf(report);
    const safeName = String(report.tender?.title || 'tender')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'tender';
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="risk-assessment-${safeName}-v${report.analysisVersion}.pdf"`);
    res.setHeader('Content-Length', String(pdf.length));
    res.setHeader('Cache-Control', 'private, no-store');
    return res.end(pdf);
  })
);

riskAssessmentRouter.post(
  '/:id/retry',
  riskRateLimit,
  asyncHandler(async (req, res) => {
    const assessment = await retryAssessment({ user: req.user, assessmentId: req.params.id });
    res.status(202).json({ assessment: assessment.toPublicJSON() });
  })
);

/** Mounted at /api/risks. */
export const riskRouter = Router();
riskRouter.use(requireAuth);

riskRouter.patch(
  '/:id/review',
  asyncHandler(async (req, res) => {
    if (req.body?.reviewStatus === undefined) {
      throw httpError(400, 'reviewStatus is required');
    }
    const risk = await reviewRisk({
      user: req.user,
      riskId: req.params.id,
      reviewStatus: req.body.reviewStatus,
      note: req.body.note,
    });
    res.json({ risk: risk.toPublicJSON() });
  })
);

export default tenderRiskRouter;
