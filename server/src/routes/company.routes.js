import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { uploadTenderDocuments } from '../middleware/upload.js';
import {
  createCompanyProfile,
  deleteCompanyDocument,
  deleteCompanyProfile,
  getCompanyProfile,
  listCompanyProfiles,
  searchCompanyKnowledge,
  updateCompanyProfile,
  uploadCompanyDocuments,
} from '../services/company.service.js';
import { asyncHandler } from '../utils/async-handler.js';
import { httpError } from '../utils/http-error.js';

/** Mounted at /api/company-profiles — owner-scoped company knowledge base. */
const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(await listCompanyProfiles({ user: req.user }));
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const profile = await createCompanyProfile({ user: req.user, body: req.body });
    res.status(201).json({ profile });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(await getCompanyProfile({ user: req.user, profileId: req.params.id }));
  })
);

router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const profile = await updateCompanyProfile({
      user: req.user,
      profileId: req.params.id,
      body: req.body,
    });
    res.json({ profile });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    res.json(await deleteCompanyProfile({ user: req.user, profileId: req.params.id }));
  })
);

router.post(
  '/:id/documents',
  uploadTenderDocuments,
  asyncHandler(async (req, res) => {
    const files = req.files || [];
    if (!files.length) throw httpError(400, 'Attach at least one PDF or DOCX file in the "files" field');
    const result = await uploadCompanyDocuments({
      user: req.user,
      profileId: req.params.id,
      files,
    });
    res.status(201).json(result);
  })
);

router.delete(
  '/:id/documents/:documentId',
  asyncHandler(async (req, res) => {
    res.json(
      await deleteCompanyDocument({
        user: req.user,
        profileId: req.params.id,
        documentId: req.params.documentId,
      })
    );
  })
);

router.get(
  '/:id/evidence',
  asyncHandler(async (req, res) => {
    const result = await searchCompanyKnowledge({
      user: req.user,
      profileId: req.params.id,
      query: req.query.query || req.query.q,
      limit: Math.min(20, Math.max(1, Number(req.query.limit) || 8)),
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(result);
  })
);

export default router;
