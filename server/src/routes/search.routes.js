import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { BidGeneration } from '../models/bid-generation.model.js';
import { CompanyProfile } from '../models/company-profile.model.js';
import { DocumentFile } from '../models/document.model.js';
import { Note } from '../models/note.model.js';
import { Tender } from '../models/tender.model.js';
import { asyncHandler } from '../utils/async-handler.js';
import { escapeRegex } from '../utils/validate.js';

const router = Router();
router.use(requireAuth);

const STATUS_LABELS = {
  draft: 'Draft',
  generating: 'Generating',
  generated: 'Generated',
  under_review: 'Under review',
  approved: 'Approved',
  ready_for_export: 'Ready for export',
  generation_failed: 'Generation failed',
  needs_information: 'Needs information',
  rejected: 'Rejected',
};

/** Permission-aware global search across the signed-in user's own records. */
router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const term = String(req.query.q || '').trim().slice(0, 100);
    const type = ['all', 'tenders', 'bids', 'documents', 'notes', 'companies'].includes(req.query.type)
      ? req.query.type
      : 'all';

    if (term.length < 2) {
      res.json({ query: term, results: [] });
      return;
    }

    const owner = req.user._id;
    const pattern = new RegExp(escapeRegex(term), 'i');
    const wants = (name) => type === 'all' || type === name;
    const results = [];

    if (wants('tenders')) {
      const tenders = await Tender.find({
        owner,
        $or: [{ title: pattern }, { buyer: pattern }, { referenceNumber: pattern }, { category: pattern }],
      })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select('title referenceNumber buyer')
        .lean();
      for (const tender of tenders) {
        results.push({
          id: String(tender._id),
          type: 'tender',
          title: tender.title,
          subtitle: tender.referenceNumber || tender.buyer || 'Tender',
          to: `/tenders/${tender._id}`,
        });
      }
    }

    if (wants('bids')) {
      const matchingTenders = await Tender.find({
        owner,
        $or: [{ title: pattern }, { referenceNumber: pattern }],
      })
        .select('_id')
        .limit(50)
        .lean();
      const or = [{ tenderId: { $in: matchingTenders.map((row) => row._id) } }];
      const statusMatch = Object.keys(STATUS_LABELS).find((key) => key.includes(term.toLowerCase().replace(/\s+/g, '_')));
      if (statusMatch) or.push({ status: statusMatch });
      const bids = await BidGeneration.find({ owner, $or: or })
        .sort({ updatedAt: -1 })
        .limit(5)
        .populate('tenderId', 'title referenceNumber')
        .lean();
      for (const bid of bids) {
        const tender = bid.tenderId && typeof bid.tenderId === 'object' ? bid.tenderId : null;
        results.push({
          id: String(bid._id),
          type: 'bid',
          title: tender?.title || 'Bid',
          subtitle: `${STATUS_LABELS[bid.status] || bid.status} · v${bid.version || 1}`,
          to: tender ? `/tenders/${tender._id}?tab=bid` : `/bids`,
        });
      }
    }

    if (wants('documents')) {
      const documents = await DocumentFile.find({ owner, originalName: pattern })
        .sort({ uploadedAt: -1 })
        .limit(5)
        .select('originalName scope processingStatus')
        .lean();
      for (const doc of documents) {
        results.push({
          id: String(doc._id),
          type: 'document',
          title: doc.originalName,
          subtitle: doc.scope === 'company' ? 'Company knowledge' : 'Tender document',
          to: `/documents/${doc._id}`,
        });
      }
    }

    if (wants('notes')) {
      const notes = await Note.find({
        owner,
        deletedAt: null,
        $or: [{ title: pattern }, { contentText: pattern }, { tags: pattern }, { category: pattern }],
      })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select('title contentText color pinned archived')
        .lean();
      for (const note of notes) {
        results.push({
          id: String(note._id),
          type: 'note',
          title: note.title || 'Untitled note',
          subtitle: note.archived ? 'Archived note' : 'Personal note',
          to: `/notes?note=${note._id}`,
        });
      }
    }

    if (wants('companies')) {
      const companies = await CompanyProfile.find({
        owner,
        $or: [{ name: pattern }, { legalName: pattern }],
      })
        .sort({ updatedAt: -1 })
        .limit(5)
        .select('name legalName')
        .lean();
      for (const company of companies) {
        results.push({
          id: String(company._id),
          type: 'company',
          title: company.name,
          subtitle: company.legalName || 'Company knowledge',
          to: '/company',
        });
      }
    }

    res.json({ query: term, results });
  })
);

export default router;
