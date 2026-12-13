import express from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import { config } from '../config.js';
import {
  downloadJsonReport,
  downloadMarkdownReport,
  getScanResult,
  healthCheck,
  listRules,
  scanGitHubRepo,
  scanTextSnippet,
  scanUploadedZip,
} from '../controllers/scan.controller.js';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.maxUploadBytes,
    files: 1,
  },
});

const scanRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.VITEST === 'true' && process.env.ENABLE_RATE_LIMIT_TEST !== 'true',
  handler: (_req, res) => {
    res.status(429).json({
      success: false,
      message: 'Too many scan requests from this IP. Please wait a few minutes before retrying.',
    });
  },
});

router.get('/health', healthCheck);
router.get('/rules', listRules);

router.post('/scan/upload', scanRateLimiter, upload.single('file'), scanUploadedZip);
router.post('/scan/text', scanRateLimiter, scanTextSnippet);
router.post('/scan/github', scanRateLimiter, scanGitHubRepo);

router.get('/scan/:scanId', getScanResult);
router.get('/scan/:scanId/report.json', downloadJsonReport);
router.get('/scan/:scanId/report.md', downloadMarkdownReport);

export default router;
