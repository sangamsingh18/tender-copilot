import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Tender, TENDER_STATUSES } from '../models/tender.model.js';
import { removeTenderBidData } from '../services/bid.service.js';
import { removeTenderComplianceData } from '../services/compliance.service.js';
import { assertTenderAccess, removeTenderDocuments } from '../services/document.service.js';
import { removeTenderRiskData } from '../services/risk.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';
import {
  dateValue,
  enumValue,
  escapeRegex,
  numberValue,
  optionalEnum,
  optionalString,
  pagination,
  requireString,
} from '../utils/validate.js';
import { tenderDocumentsRouter } from './documents.routes.js';

const router = Router();

const SORT_FIELDS = {
  createdAt: 'createdAt',
  updatedAt: 'updatedAt',
  deadline: 'submissionDeadline',
  title: 'title',
};

function sortOption(query) {
  const field = SORT_FIELDS[query.sort] || SORT_FIELDS.createdAt;
  const order = String(query.order || '').toLowerCase() === 'asc' ? 1 : -1;
  return { [field]: order, _id: 1 };
}

/**
 * Validates tender fields. In partial mode (PATCH) only supplied keys are checked,
 * and at least one update is required.
 */
function tenderPayload(body, { partial = false } = {}) {
  const payload = {};
  const has = (key) => body[key] !== undefined;

  if (!partial || has('title')) {
    payload.title = requireString(body.title, 'title', { max: 300 });
  }
  if (!partial || has('referenceNumber')) {
    payload.referenceNumber =
      optionalString(body.referenceNumber, 'referenceNumber', { max: 120 }) ?? '';
  }
  if (!partial || has('buyer')) {
    payload.buyer = optionalString(body.buyer, 'buyer', { max: 200 }) ?? '';
  }
  if (!partial || has('category')) {
    payload.category = optionalString(body.category, 'category', { max: 120 }) ?? '';
  }
  if (!partial || has('description')) {
    payload.description = optionalString(body.description, 'description', { max: 5000 }) ?? '';
  }
  if (!partial || has('estimatedValue')) {
    payload.estimatedValue = numberValue(body.estimatedValue, 'estimatedValue', { min: 0 }) ?? 0;
  }
  if (!partial || has('currency')) {
    payload.currency = optionalString(body.currency, 'currency', { max: 8 })?.toUpperCase() ?? 'USD';
  }
  if (!partial || has('submissionDeadline')) {
    payload.submissionDeadline = dateValue(body.submissionDeadline, 'submissionDeadline') ?? null;
  }
  if (has('status')) {
    payload.status = enumValue(body.status, 'status', TENDER_STATUSES);
  }

  if (partial && Object.keys(payload).length === 0) {
    throw httpError(400, 'Provide at least one field to update');
  }
  return payload;
}

router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query);
    const filter = { owner: req.user._id };

    if (req.query.status) {
      filter.status = optionalEnum(req.query.status, 'status', TENDER_STATUSES);
    }

    if (req.query.search) {
      const term = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [{ title: term }, { buyer: term }, { referenceNumber: term }];
    }

    const [items, total] = await Promise.all([
      Tender.find(filter).sort(sortOption(req.query)).skip(skip).limit(limit),
      Tender.countDocuments(filter),
    ]);

    res.json({
      items: items.map((tender) => tender.toPublicJSON()),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const tender = await Tender.create({
      ...tenderPayload(req.body),
      owner: req.user._id,
    });

    await logActivity({
      actor: req.user,
      action: 'tender.created',
      entityType: 'tender',
      entityId: tender._id,
      description: `Tender "${tender.title}" created`,
      req,
    });

    res.status(201).json({ tender: tender.toPublicJSON() });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const tender = await Tender.findById(req.params.id).populate('owner', 'email displayName');
    if (!tender) throw httpError(404, 'Tender not found');
    await assertTenderAccess(tender, req.user);

    res.json({ tender: tender.toPublicJSON() });
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const tender = await Tender.findById(req.params.id);
    if (!tender) throw httpError(404, 'Tender not found');
    const access = await assertTenderAccess(tender, req.user);

    Object.assign(tender, tenderPayload(req.body, { partial: true }));
    await tender.save();
    await tender.populate('owner', 'email displayName');

    await logActivity({
      actor: req.user,
      action: access.isAdmin ? 'tender.updated_by_admin' : 'tender.updated',
      entityType: 'tender',
      entityId: tender._id,
      description: `Tender "${tender.title}" updated`,
      req,
    });

    res.json({ tender: tender.toPublicJSON() });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const tender = await Tender.findById(req.params.id);
    if (!tender) throw httpError(404, 'Tender not found');
    const access = await assertTenderAccess(tender, req.user);

    const documentsRemoved = await removeTenderDocuments(tender._id);
    await removeTenderRiskData(tender._id);
    await removeTenderComplianceData(tender._id);
    await removeTenderBidData(tender._id);
    await tender.deleteOne();

    await logActivity({
      actor: req.user,
      action: access.isAdmin ? 'tender.deleted_by_admin' : 'tender.deleted',
      entityType: 'tender',
      entityId: tender._id,
      description: `Tender "${tender.title}" deleted with ${documentsRemoved} document(s)`,
      req,
    });

    res.json({ ok: true, id: tender._id.toString(), documentsRemoved });
  })
);

// Phase 3: documents scoped to a tender (/api/tenders/:id/documents)
router.use('/:id/documents', tenderDocumentsRouter);

export default router;
