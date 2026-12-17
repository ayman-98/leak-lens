import express from 'express';
import rateLimit from 'express-rate-limit';
import { getMe, login, logout, signup } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.VITEST === 'true' && process.env.ENABLE_AUTH_RATE_LIMIT_TEST !== 'true',
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many authentication attempts. Please wait 15 minutes and try again.',
    });
  },
});

router.post('/signup', authRateLimiter, signup);
router.post('/login', authRateLimiter, login);
router.get('/me', requireAuth, getMe);
router.post('/logout', logout);

export default router;
