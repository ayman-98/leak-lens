import express from 'express';
import {
  getAdminStats,
  listAdminUsers,
  listRecentLogins,
} from '../controllers/admin.controller.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.use(requireAuth, requireAdmin);

router.get('/stats', getAdminStats);
router.get('/users', listAdminUsers);
router.get('/logins', listRecentLogins);

export default router;
