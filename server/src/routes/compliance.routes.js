import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { complianceRateLimit } from '../middleware/rate-limit.js';
import { buildComplianceCsv, buildComplianceReportPdf } from '../services/compliance-report.service.js';
import {
  getAssessment,
  getAssessmentHistory,
  getAssessmentReport,
  getBidderProfile,
  getComplianceMatrix,
  getLatestAssessment,
  listAssessmentRequirements,
  reassess,
  retryAssessment,
  reviewRequirement,
  startAssessment,
  updateBidderProfile,
} from '../services/compliance.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';

function safeFilename(title) {
  return (
    String(title || 'tender')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'tender'
  );
}

/** Mounted at /api/tenders — tender-scoped compliance entry points. */
export const tenderComplianceRouter = Router();
tenderComplianceRouter.use(requireAuth);

tenderComplianceRouter.post(
  '/:id/compliance-assessment',
  complianceRateLimit,
  asyncHandler(async (req, res) => {
    const assessment = await startAssessment({ user: req.user, tenderId: req.params.id });
    res.status(202).json({ assessment: assessment.toPublicJSON() });
  })
);

tenderComplianceRouter.get(
  '/:id/compliance-assessment',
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

tenderComplianceRouter.get(
  '/:id/compliance-assessment/history',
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

tenderComplianceRouter.get(
  '/:id/bidder-profile',
  asyncHandler(async (req, res) => {
    const result = await getBidderProfile({ user: req.user, tenderId: req.params.id });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

tenderComplianceRouter.put(
  '/:id/bidder-profile',
  asyncHandler(async (req, res) => {
    const profile = await updateBidderProfile({
      user: req.user,
      tenderId: req.params.id,
      body: req.body,
    });
    res.json({ profile });
  })
);

/** Mounted at /api/compliance-assessments. */
export const complianceAssessmentRouter = Router();
complianceAssessmentRouter.use(requireAuth);

complianceAssessmentRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await getAssessment({ user: req.user, assessmentId: req.params.id });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

complianceAssessmentRouter.get(
  '/:id/matrix',
  asyncHandler(async (req, res) => {
    const result = await getComplianceMatrix({ user: req.user, assessmentId: req.params.id });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

complianceAssessmentRouter.get(
  '/:id/requirements',
  asyncHandler(async (req, res) => {
    const result = await listAssessmentRequirements({
      user: req.user,
      assessmentId: req.params.id,
      query: req.query,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

complianceAssessmentRouter.get(
  '/:id/report',
  asyncHandler(async (req, res) => {
    const report = await getAssessmentReport({ user: req.user, assessmentId: req.params.id });
    const format = String(req.query.format || 'json').toLowerCase();
    const safeName = safeFilename(report.tender?.title);

    if (!['pdf', 'csv'].includes(format)) {
      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({ report });
    }

    if (format === 'csv') {
      const csv = buildComplianceCsv(report);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="compliance-matrix-${safeName}-v${report.analysisVersion}.csv"`
      );
      res.setHeader('Cache-Control', 'private, no-store');
      return res.end(csv);
    }

    const pdf = await buildComplianceReportPdf(report);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="compliance-assessment-${safeName}-v${report.analysisVersion}.pdf"`
    );
    res.setHeader('Content-Length', String(pdf.length));
    res.setHeader('Cache-Control', 'private, no-store');
    return res.end(pdf);
  })
);

complianceAssessmentRouter.post(
  '/:id/reassess',
  complianceRateLimit,
  asyncHandler(async (req, res) => {
    const assessment = await reassess({ user: req.user, assessmentId: req.params.id });
    res.status(202).json({ assessment: assessment.toPublicJSON() });
  })
);

complianceAssessmentRouter.post(
  '/:id/retry',
  complianceRateLimit,
  asyncHandler(async (req, res) => {
    const assessment = await retryAssessment({ user: req.user, assessmentId: req.params.id });
    res.status(202).json({ assessment: assessment.toPublicJSON() });
  })
);

/** Mounted at /api/compliance-requirements. */
export const complianceRequirementRouter = Router();
complianceRequirementRouter.use(requireAuth);

complianceRequirementRouter.patch(
  '/:id/review',
  asyncHandler(async (req, res) => {
    if (req.body?.action === undefined) throw httpError(400, 'action is required');
    const requirement = await reviewRequirement({
      user: req.user,
      requirementId: req.params.id,
      body: req.body,
    });
    res.json({ requirement: requirement.toPublicJSON() });
  })
);

export default tenderComplianceRouter;
