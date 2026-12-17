import { z } from 'zod';
import {
  deleteUserDismissal,
  getUserScanHistoryDetail,
  listUserDismissals,
  listUserScanHistory,
  upsertUserDismissal,
} from '../services/historyService.js';
import { scanStore } from '../store/scanStore.js';

const uuidSchema = z.string().uuid();

const createDismissalSchema = z.object({
  projectName: z.string({ required_error: 'projectName is required.' }).trim().min(1).max(300),
  fingerprint: z.string({ required_error: 'fingerprint is required.' }).trim().min(1).max(200),
  status: z.enum(['false_positive', 'accepted_risk']),
  reason: z.string().trim().max(500).optional().default(''),
});

export async function listScanHistory(req, res, next) {
  try {
    const limit = Number.parseInt(req.query.limit, 10) || 50;
    const scans = await listUserScanHistory(req.user.id, limit);
    return res.status(200).json({
      success: true,
      data: { scans },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getScanHistoryItem(req, res, next) {
  try {
    const parsedId = uuidSchema.safeParse(req.params.scanId);
    if (!parsedId.success) {
      return res.status(404).json({ success: false, message: 'Scan history entry not found.' });
    }

    const detail = await getUserScanHistoryDetail(req.user.id, parsedId.data);
    if (!detail) {
      return res.status(404).json({ success: false, message: 'Scan history entry not found.' });
    }

    const liveEntry = scanStore.getEntry(parsedId.data);
    const fullReportAvailable = Boolean(liveEntry && liveEntry.ownerId === req.user.id);

    return res.status(200).json({
      success: true,
      data: {
        ...detail,
        fullReportAvailable,
      },
    });
  } catch (err) {
    return next(err);
  }
}

export async function getDismissals(req, res, next) {
  try {
    const projectName = String(req.query.projectName || '').trim();
    const dismissals = await listUserDismissals(req.user.id, projectName);
    return res.status(200).json({
      success: true,
      data: { dismissals },
    });
  } catch (err) {
    return next(err);
  }
}

export async function createOrUpdateDismissal(req, res, next) {
  try {
    const parsed = createDismissalSchema.safeParse(req.body);
    if (!parsed.success) {
      const msg = parsed.error.issues[0]?.message || 'Invalid dismissal payload.';
      return res.status(400).json({ success: false, message: msg });
    }

    const dismissal = await upsertUserDismissal({
      userId: req.user.id,
      projectName: parsed.data.projectName,
      fingerprint: parsed.data.fingerprint,
      status: parsed.data.status,
      reason: parsed.data.reason,
    });

    return res.status(200).json({
      success: true,
      data: { dismissal },
    });
  } catch (err) {
    return next(err);
  }
}

export async function restoreDismissal(req, res, next) {
  try {
    const parsedId = uuidSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      return res.status(404).json({ success: false, message: 'Dismissal not found.' });
    }

    const deleted = await deleteUserDismissal({
      userId: req.user.id,
      dismissalId: parsedId.data,
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Dismissal not found.' });
    }

    return res.status(200).json({
      success: true,
      data: { restored: deleted },
    });
  } catch (err) {
    return next(err);
  }
}
