import express from 'express';
import {
  createOrUpdateDismissal,
  getDismissals,
  getScanHistoryItem,
  listScanHistory,
  restoreDismissal,
} from '../controllers/history.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/history', requireAuth, listScanHistory);
router.get('/history/:scanId', requireAuth, getScanHistoryItem);

router.get('/dismissals', requireAuth, getDismissals);
router.post('/dismissals', requireAuth, createOrUpdateDismissal);
router.delete('/dismissals/:id', requireAuth, restoreDismissal);

export default router;
