import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { bidRateLimit } from '../middleware/rate-limit.js';
import { buildBidDocx, buildBidPdf, exportFilename } from '../services/bid-report.service.js';
import {
  compareVersions,
  getFinancialProposal,
  getGeneration,
  getProgress,
  getTenderGeneration,
  getVersionHistory,
  listRequirementMapping,
  listSections,
  listTenderGenerations,
  listUserGenerations,
  prepareExport,
  regenerateSection,
  restoreVersion,
  retryGeneration,
  reviewBid,
  reviewSection,
  startGeneration,
  updateFinancialProposal,
  updateSection,
} from '../services/bid.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';

/** Mounted at /api/tenders — tender-scoped bid entry points. */
export const tenderBidRouter = Router();
tenderBidRouter.use(requireAuth);

tenderBidRouter.get(
  '/:id/bid-generation',
  asyncHandler(async (req, res) => {
    const result = await getTenderGeneration({ user: req.user, tenderId: req.params.id });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

tenderBidRouter.post(
  '/:id/bid-generation',
  bidRateLimit,
  asyncHandler(async (req, res) => {
    const generation = await startGeneration({
      user: req.user,
      tenderId: req.params.id,
      body: req.body,
    });
    res.status(202).json({ generation: generation.toPublicJSON() });
  })
);

tenderBidRouter.get(
  '/:id/bid-generation/history',
  asyncHandler(async (req, res) => {
    const result = await listTenderGenerations({
      user: req.user,
      tenderId: req.params.id,
      query: req.query,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

/** Mounted at /api/bid-generations. */
export const bidGenerationRouter = Router();
bidGenerationRouter.use(requireAuth);

/** Owner-scoped list of bid generations ("My bids"). */
bidGenerationRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const result = await listUserGenerations({ user: req.user, query: req.query });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

bidGenerationRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await getGeneration({ user: req.user, generationId: req.params.id });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

bidGenerationRouter.get(
  '/:id/progress',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(await getProgress({ user: req.user, generationId: req.params.id }));
  })
);

bidGenerationRouter.get(
  '/:id/sections',
  asyncHandler(async (req, res) => {
    const result = await listSections({
      user: req.user,
      generationId: req.params.id,
      query: req.query,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

bidGenerationRouter.get(
  '/:id/requirements',
  asyncHandler(async (req, res) => {
    const result = await listRequirementMapping({
      user: req.user,
      generationId: req.params.id,
      query: req.query,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

bidGenerationRouter.post(
  '/:id/regenerate',
  bidRateLimit,
  asyncHandler(async (req, res) => {
    const result = await retryGeneration({ user: req.user, generationId: req.params.id });
    res.status(202).json({ generation: result.toPublicJSON() });
  })
);

bidGenerationRouter.post(
  '/:id/retry',
  bidRateLimit,
  asyncHandler(async (req, res) => {
    const result = await retryGeneration({ user: req.user, generationId: req.params.id, failedOnly: true });
    res.status(202).json({ generation: result.toPublicJSON() });
  })
);

bidGenerationRouter.post(
  '/:id/review',
  asyncHandler(async (req, res) => {
    if (req.body?.action === undefined) throw httpError(400, 'action is required');
    const generation = await reviewBid({
      user: req.user,
      generationId: req.params.id,
      body: req.body,
    });
    res.json({ generation });
  })
);

bidGenerationRouter.get(
  '/:id/financial-proposal',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(await getFinancialProposal({ user: req.user, generationId: req.params.id }));
  })
);

bidGenerationRouter.put(
  '/:id/financial-proposal',
  asyncHandler(async (req, res) => {
    const result = await updateFinancialProposal({
      user: req.user,
      generationId: req.params.id,
      body: req.body,
    });
    res.json(result);
  })
);

bidGenerationRouter.get(
  '/:id/history',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(await getVersionHistory({ user: req.user, generationId: req.params.id }));
  })
);

bidGenerationRouter.get(
  '/:id/compare',
  asyncHandler(async (req, res) => {
    const result = await compareVersions({
      user: req.user,
      generationId: req.params.id,
      from: req.query.from,
      to: req.query.to,
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

bidGenerationRouter.post(
  '/:id/restore',
  asyncHandler(async (req, res) => {
    const result = await restoreVersion({
      user: req.user,
      generationId: req.params.id,
      version: req.body?.version,
    });
    res.json(result);
  })
);

bidGenerationRouter.get(
  '/:id/export',
  asyncHandler(async (req, res) => {
    const format = String(req.query.format || 'pdf').toLowerCase();
    if (!['pdf', 'docx', 'json'].includes(format)) {
      throw httpError(400, 'format must be pdf, docx or json');
    }
    const sectionKey = String(req.query.section || '').trim();
    const data = await prepareExport({
      user: req.user,
      generationId: req.params.id,
      sectionKey,
    });

    if (format === 'json') {
      res.setHeader('Cache-Control', 'private, no-store');
      return res.json({ export: data });
    }

    const filename = exportFilename(
      { ...data, generation: data.generation, sectionExport: data.sectionExport },
      format
    );
    res.setHeader('Cache-Control', 'private, no-store');

    if (format === 'pdf') {
      const pdf = await buildBidPdf(data);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Content-Length', String(pdf.length));
      return res.end(pdf);
    }

    const docx = buildBidDocx(data);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    );
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', String(docx.length));
    return res.end(docx);
  })
);

/** Mounted at /api/bid-sections. */
export const bidSectionRouter = Router();
bidSectionRouter.use(requireAuth);

bidSectionRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const result = await updateSection({
      user: req.user,
      sectionId: req.params.id,
      body: req.body,
    });
    res.json(result);
  })
);

bidSectionRouter.post(
  '/:id/regenerate',
  bidRateLimit,
  asyncHandler(async (req, res) => {
    const result = await regenerateSection({
      user: req.user,
      sectionId: req.params.id,
      body: req.body,
    });
    res.json(result);
  })
);

bidSectionRouter.post(
  '/:id/review',
  asyncHandler(async (req, res) => {
    if (req.body?.action === undefined) throw httpError(400, 'action is required');
    const result = await reviewSection({
      user: req.user,
      sectionId: req.params.id,
      body: req.body,
    });
    res.json(result);
  })
);

export default tenderBidRouter;
