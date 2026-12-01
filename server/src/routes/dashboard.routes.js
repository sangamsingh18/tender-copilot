import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { ActivityLog } from '../models/activity-log.model.js';
import { BidGeneration, BID_STATUSES } from '../models/bid-generation.model.js';
import { DocumentFile } from '../models/document.model.js';
import { Tender, TENDER_STATUSES } from '../models/tender.model.js';
import { asyncHandler } from '../utils/async-handler.js';
import { pagination } from '../utils/validate.js';

const router = Router();

router.use(requireAuth);

function monthKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(date) {
  return date.toLocaleString('en-US', { month: 'short' });
}

/** Personal dashboard summary, scoped to the signed-in user. */
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const owner = req.user._id;
    const now = new Date();
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const throughputStart = new Date();
    throughputStart.setDate(1);
    throughputStart.setHours(0, 0, 0, 0);
    throughputStart.setMonth(throughputStart.getMonth() - 5);

    const [
      total,
      active,
      addedThisMonth,
      documents,
      recentTenders,
      activity,
      tendersByStatus,
      bidTotals,
      bidStatusRows,
      recentBids,
      deadlineRows,
      knowledgeBase,
      throughputRows,
    ] = await Promise.all([
      Tender.countDocuments({ owner }),
      Tender.countDocuments({ owner, status: { $nin: ['won', 'lost', 'archived'] } }),
      Tender.countDocuments({ owner, createdAt: { $gte: startOfMonth } }),
      Tender.aggregate([
        { $match: { owner } },
        { $group: { _id: null, documents: { $sum: '$documentsProcessed' }, value: { $sum: '$estimatedValue' } } },
      ]),
      Tender.find({ owner }).sort({ createdAt: -1 }).limit(5),
      ActivityLog.find({ actor: owner }).sort({ createdAt: -1 }).limit(8),
      Tender.aggregate([{ $match: { owner } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      BidGeneration.aggregate([
        { $match: { owner } },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            inProgress: {
              $sum: { $cond: [{ $in: ['$status', ['draft', 'generating']] }, 1, 0] },
            },
            awaitingReview: {
              $sum: {
                $cond: [
                  { $in: ['$status', ['generated', 'needs_information', 'under_review']] },
                  1,
                  0,
                ],
              },
            },
            approved: {
              $sum: { $cond: [{ $in: ['$status', ['approved', 'ready_for_export']] }, 1, 0] },
            },
            failed: { $sum: { $cond: [{ $eq: ['$status', 'generation_failed'] }, 1, 0] } },
            exports: { $sum: '$exportCount' },
            averageDurationMs: { $avg: '$durationMs' },
            sections: { $sum: '$sectionCount' },
            requirementsMapped: { $sum: '$requirementsMapped' },
          },
        },
      ]),
      BidGeneration.aggregate([
        { $match: { owner } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      BidGeneration.find({ owner })
        .sort({ updatedAt: -1 })
        .limit(5)
        .populate('tenderId', 'title referenceNumber')
        .lean(),
      Tender.find({
        owner,
        status: { $nin: ['won', 'lost', 'archived'] },
        submissionDeadline: { $gte: now },
      })
        .sort({ submissionDeadline: 1 })
        .limit(5)
        .select('title referenceNumber buyer submissionDeadline status')
        .lean(),
      DocumentFile.aggregate([
        { $match: { owner, scope: 'company' } },
        {
          $group: {
            _id: null,
            documents: { $sum: 1 },
            processed: { $sum: { $cond: [{ $eq: ['$processingStatus', 'completed'] }, 1, 0] } },
            failed: { $sum: { $cond: [{ $eq: ['$processingStatus', 'failed'] }, 1, 0] } },
            pages: { $sum: '$pageCount' },
          },
        },
      ]),
      BidGeneration.aggregate([
        { $match: { owner, createdAt: { $gte: throughputStart } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
            count: { $sum: 1 },
            approved: {
              $sum: { $cond: [{ $in: ['$status', ['approved', 'ready_for_export']] }, 1, 0] },
            },
          },
        },
      ]),
    ]);

    const statusCounts = Object.fromEntries(TENDER_STATUSES.map((status) => [status, 0]));
    for (const row of tendersByStatus) {
      if (row._id in statusCounts) statusCounts[row._id] = row.count;
    }

    const bidStatusCounts = Object.fromEntries(BID_STATUSES.map((status) => [status, 0]));
    for (const row of bidStatusRows) {
      if (row._id in bidStatusCounts) bidStatusCounts[row._id] = row.count;
    }

    const bidSummary = bidTotals[0] || {};
    const kb = knowledgeBase[0] || {};
    const throughputMap = new Map(throughputRows.map((row) => [row._id, row]));

    const throughput = Array.from({ length: 6 }).map((_, index) => {
      const date = new Date(throughputStart);
      date.setMonth(throughputStart.getMonth() + index);
      const key = monthKey(date);
      const row = throughputMap.get(key);
      return {
        month: key,
        label: monthLabel(date),
        count: row?.count || 0,
        approved: row?.approved || 0,
      };
    });

    res.json({
      stats: {
        totalTenders: total,
        activeTenders: active,
        addedThisMonth,
        documentsProcessed: documents[0]?.documents ?? 0,
        pipelineValue: documents[0]?.value ?? 0,
      },
      bids: {
        totals: {
          total: bidSummary.total || 0,
          inProgress: bidSummary.inProgress || 0,
          awaitingReview: bidSummary.awaitingReview || 0,
          approved: bidSummary.approved || 0,
          failed: bidSummary.failed || 0,
          exports: bidSummary.exports || 0,
          averageDurationMs: Math.round(bidSummary.averageDurationMs || 0),
          sections: bidSummary.sections || 0,
          requirementsMapped: bidSummary.requirementsMapped || 0,
        },
        byStatus: bidStatusCounts,
      },
      knowledgeBase: {
        documents: kb.documents || 0,
        processed: kb.processed || 0,
        failed: kb.failed || 0,
        pages: kb.pages || 0,
      },
      tendersByStatus: statusCounts,
      throughput,
      upcomingDeadlines: deadlineRows.map((row) => ({
        id: String(row._id),
        title: row.title,
        referenceNumber: row.referenceNumber || '',
        buyer: row.buyer || '',
        submissionDeadline: row.submissionDeadline,
        status: row.status,
      })),
      recentBids: recentBids.map((row) => {
        const tender = row.tenderId && typeof row.tenderId === 'object' ? row.tenderId : null;
        return {
          id: String(row._id),
          tenderId: tender ? String(tender._id) : String(row.tenderId || ''),
          tenderTitle: tender?.title || '',
          tenderReference: tender?.referenceNumber || '',
          status: row.status,
          version: row.version || 1,
          readiness: (row.readiness || {}).status || '',
          sectionCount: row.sectionCount || 0,
          updatedAt: row.updatedAt,
        };
      }),
      recentTenders: recentTenders.map((tender) => tender.toPublicJSON()),
      activity: activity.map((entry) => entry.toPublicJSON()),
    });
  })
);

router.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const { page, limit, skip } = pagination(req.query);
    const filter = { actor: req.user._id };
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
