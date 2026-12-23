import { adminBilling } from '../services/payment/payment.admin.js';
import { Subscription } from '../models/subscription.model.js';
import { Router } from 'express';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { ActivityLog } from '../models/activity-log.model.js';
import { Message } from '../models/message.model.js';
import { bidAdminOverview } from '../services/bid.service.js';
import { companyAdminOverview } from '../services/company.service.js';
import {
  complianceAdminOverview,
  getComplianceConfig,
  getComplianceWeights,
  updateComplianceWeights,
} from '../services/compliance.service.js';
import { indexingOverview } from '../services/indexing.service.js';
import { getRiskConfig, riskAdminOverview, updateRiskWeights } from '../services/risk.service.js';
import { Tender, TENDER_STATUSES } from '../models/tender.model.js';
import { User } from '../models/user.model.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';
import { logActivity } from '../utils/log-activity.js';
import { enumValue, escapeRegex, optionalEnum, pagination } from '../utils/validate.js';

const router = Router();

router.use(requireAuth, requireAdmin, (req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
router.use('/billing',adminBilling);

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalUsers,
      activeUsers,
      activeLast30Days,
      newUsersLast7Days,
      registrations,
      totalTenders,
      tendersByStatus,
      documentTotals,
      recentUsers,
      recentTenders,
      recentActivity,
      aiIndexing,
      aiQueryTotals,
      aiProviders,
      riskOverview,
      complianceOverview,
      bidOverview,
      companyOverview,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ status: 'active' }),
      User.countDocuments({ status: 'active', lastLoginAt: { $gte: thirtyDaysAgo } }),
      User.countDocuments({ createdAt: { $gte: sevenDaysAgo } }),
      User.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      Tender.countDocuments(),
      Tender.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Tender.aggregate([
        {
          $group: {
            _id: null,
            documents: { $sum: '$documentsProcessed' },
            value: { $sum: '$estimatedValue' },
          },
        },
      ]),
      User.find().sort({ createdAt: -1 }).limit(5),
      Tender.find().populate('owner', 'email displayName').sort({ createdAt: -1 }).limit(5),
      ActivityLog.find({entityType:{$ne:"note"}}).sort({ createdAt: -1 }).limit(8),
      indexingOverview(),
      Message.aggregate([
        { $match: { role: 'assistant' } },
        {
          $group: {
            _id: null,
            queries: { $sum: 1 },
            avgLatencyMs: { $avg: '$latencyMs' },
            totalTokens: { $sum: { $ifNull: ['$usage.totalTokens', 0] } },
            insufficient: { $sum: { $cond: ['$insufficientEvidence', 1, 0] } },
            failed: { $sum: { $cond: [{ $gt: ['$error', ''] }, 1, 0] } },
          },
        },
      ]),
      Message.aggregate([
        { $match: { role: 'assistant' } },
        { $group: { _id: { $ifNull: ['$llm.provider', 'unknown'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      riskAdminOverview(),
      complianceAdminOverview(),
      bidAdminOverview(),
      companyAdminOverview(),
    ]);

    const statusCounts = Object.fromEntries(TENDER_STATUSES.map((status) => [status, 0]));
    for (const row of tendersByStatus) {
      if (row._id in statusCounts) statusCounts[row._id] = row.count;
    }

    const aiTotals = aiQueryTotals[0] || {};
    const ai = {
      indexedDocuments: aiIndexing.indexedDocuments,
      totalIndexedDocuments: aiIndexing.totalIndexedDocuments,
      totalChunks: aiIndexing.totalChunks,
      indexingFailures: aiIndexing.failures,
      indexingByStatus: aiIndexing.byStatus,
      recentIndexing: aiIndexing.recent,
      failedJobs: aiIndexing.failedJobs,
      queries: {
        total: aiTotals.queries || 0,
        averageLatencyMs: Math.round(aiTotals.avgLatencyMs || 0),
        totalTokens: aiTotals.totalTokens || 0,
        insufficientAnswers: aiTotals.insufficient || 0,
        failed: aiTotals.failed || 0,
      },
      providers: Object.fromEntries(aiProviders.map((row) => [row._id, row.count])),
    };

    res.json({
      ai,
      risk: riskOverview,
      compliance: complianceOverview,
      bids: bidOverview,
      company: companyOverview,
      stats: {
        totalUsers,
        activeUsers,
        activeLast30Days,
        newUsersLast7Days,
        registrations,
        totalTenders,
        documentsProcessed: documentTotals[0]?.documents ?? 0,
        pipelineValue: documentTotals[0]?.value ?? 0,
        tendersByStatus: statusCounts,
      },
      recentUsers: recentUsers.map(({id,displayName,email,role,status,photoURL,createdAt})=>({id,displayName,email,role,status,photoURL,createdAt})),
      recentTenders: recentTenders.map((tender) => tender.toPublicJSON()),
      recentActivity: recentActivity.map((entry) => entry.toPublicJSON()),
    });
  })
);

/** AI indexing and query statistics (live from MongoDB + index records). */
router.get(
  '/ai',
  asyncHandler(async (req, res) => {
    const [indexing, totals, providers] = await Promise.all([
      indexingOverview(),
      Message.aggregate([
        { $match: { role: 'assistant' } },
        {
          $group: {
            _id: null,
            queries: { $sum: 1 },
            avgLatencyMs: { $avg: '$latencyMs' },
            totalTokens: { $sum: { $ifNull: ['$usage.totalTokens', 0] } },
            insufficient: { $sum: { $cond: ['$insufficientEvidence', 1, 0] } },
          },
        },
      ]),
      Message.aggregate([
        { $match: { role: 'assistant' } },
        { $group: { _id: { $ifNull: ['$llm.provider', 'unknown'] }, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      indexing,
      queries: {
        total: totals[0]?.queries || 0,
        averageLatencyMs: Math.round(totals[0]?.avgLatencyMs || 0),
        totalTokens: totals[0]?.totalTokens || 0,
        insufficientAnswers: totals[0]?.insufficient || 0,
      },
      providers: Object.fromEntries(providers.map((row) => [row._id, row.count])),
    });
  })
);

/** Phase 6: platform-wide risk assessment statistics (live from MongoDB). */
router.get(
  '/risks',
  asyncHandler(async (req, res) => {
    const [overview, config] = await Promise.all([riskAdminOverview(), getRiskConfig()]);
    res.json({ ...overview, config });
  })
);

/** Configurable category weights used by every new assessment. */
router.get(
  '/risk-config',
  asyncHandler(async (req, res) => {
    res.json(await getRiskConfig());
  })
);

router.patch(
  '/risk-config',
  asyncHandler(async (req, res) => {
    const weights = req.body?.weights;
    const config = await updateRiskWeights({ user: req.user, weights });
    res.json({ config });
  })
);

/** Phase 8: platform-wide bid generation statistics (live from MongoDB). */
router.get(
  '/bids',
  asyncHandler(async (req, res) => {
    const [bids, company] = await Promise.all([bidAdminOverview(), companyAdminOverview()]);
    res.json({ ...bids, company });
  })
);

/** Phase 7: platform-wide compliance statistics and scoring configuration. */
router.get(
  '/compliance',
  asyncHandler(async (req, res) => {
    const [overview, config] = await Promise.all([complianceAdminOverview(), getComplianceConfig()]);
    res.json({ ...overview, config });
  })
);

router.get(
  '/compliance-config',
  asyncHandler(async (req, res) => {
    const weights = await getComplianceWeights();
    res.json({ weights, ...(await getComplianceConfig()) });
  })
);

router.patch(
  '/compliance-config',
  asyncHandler(async (req, res) => {
    const config = await updateComplianceWeights({ user: req.user, weights: req.body?.weights });
    res.json({ config });
  })
);

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};

    if (req.query.role) filter.role = optionalEnum(req.query.role, 'role', ['user', 'admin']);
    if (req.query.status) filter.status = optionalEnum(req.query.status, 'status', ['active', 'disabled']);
    if (req.query.search) {
      const term = new RegExp(escapeRegex(String(req.query.search).slice(0, 120)), 'i');
      filter.$or = [{ email: term }, { displayName: term }];
    }

    const [items, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);

    const subscriptions = await Subscription.find({ owner: { $in: items.map(user => user._id) } });
    const byOwner = new Map(subscriptions.map(sub => [String(sub.owner),sub.toPublicJSON()]));
    res.json({
      items: items.map(({ id, displayName, email, role, status, photoURL, createdAt, lastLoginAt }) =>
        ({ id, displayName, email, role, status, photoURL, createdAt, lastLoginAt, subscription: byOwner.get(id) })),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

router.patch(
  '/users/:id/role',
  asyncHandler(async (req, res) => {
    const role = enumValue(req.body.role, 'role', ['user', 'admin']);
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) throw httpError(400, 'Invalid user id');
    const target = await User.findById(req.params.id);
    if (!target) throw httpError(404, 'User not found');

    if (target._id.equals(req.user._id)) {
      throw httpError(400, 'You cannot change your own role');
    }

    const previous = target.role;
    target.role = role;
    target.sessions = [];
    target.tokenVersion += 1;
    await target.save();

    await logActivity({
      actor: req.user,
      action: 'user.role_changed',
      entityType: 'user',
      entityId: target._id,
      description: `${target.email} role changed from ${previous} to ${role}`,
      req,
    });

    res.json({ user: target.toPublicJSON() });
  })
);

router.patch(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    const status = enumValue(req.body.status, 'status', ['active', 'disabled']);
    if (!/^[a-f0-9]{24}$/i.test(req.params.id)) throw httpError(400, 'Invalid user id');
    const target = await User.findById(req.params.id);
    if (!target) throw httpError(404, 'User not found');

    if (target._id.equals(req.user._id)) {
      throw httpError(400, 'You cannot change your own account status');
    }

    const previous = target.status;
    target.status = status;
    target.sessions = [];
    target.tokenVersion += 1;
    await target.save();

    await logActivity({
      actor: req.user,
      action: 'user.status_changed',
      entityType: 'user',
      entityId: target._id,
      description: `${target.email} status changed from ${previous} to ${status}`,
      req,
    });

    res.json({ user: target.toPublicJSON() });
  })
);

router.get(
  '/tenders',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};

    if (req.query.status) filter.status = optionalEnum(req.query.status, 'status', TENDER_STATUSES);
    if (req.query.search) {
      const term = new RegExp(escapeRegex(String(req.query.search).slice(0, 120)), 'i');
      filter.$or = [{ title: term }, { buyer: term }, { referenceNumber: term }];
    }

    const [items, total] = await Promise.all([
      Tender.find(filter)
        .populate('owner', 'email displayName')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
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

router.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query);
    const filter = {};
    filter.entityType = { $ne: 'note' };
    // Exact match: actions are dotted identifiers, not regex patterns.
    if (req.query.action) filter.action = String(req.query.action).trim();

    const [items, total] = await Promise.all([
      ActivityLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      ActivityLog.countDocuments(filter),
    ]);

    res.json({
      items: items.map((entry) => entry.toPublicJSON()),
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
    });
  })
);

export default router;
