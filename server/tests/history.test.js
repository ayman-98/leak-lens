import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const memDb = {
  scanHistory: [],
  scanFingerprints: [],
  dismissals: [],
};

vi.mock('../src/db/index.js', () => ({
  query: vi.fn(async (sql, params = []) => {
    const normalized = String(sql).replace(/\s+/g, ' ').trim();

    if (normalized.startsWith('SELECT id, risk_score, created_at FROM scan_history')) {
      const [userId, projectName, excludeScanId] = params;
      const matches = memDb.scanHistory
        .filter(
          (r) =>
            r.user_id === userId &&
            r.project_name === projectName &&
            r.id !== excludeScanId
        )
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return { rows: matches.slice(0, 1) };
    }

    if (normalized.startsWith('SELECT fingerprint, rule_id, rule_name')) {
      const [scanId] = params;
      return {
        rows: memDb.scanFingerprints.filter((f) => f.scan_id === scanId),
      };
    }

    if (normalized.startsWith('INSERT INTO scan_history')) {
      const [
        id,
        user_id,
        source_type,
        project_name,
        created_at,
        status,
        critical_count,
        high_count,
        medium_count,
        low_count,
        total_findings,
        risk_score,
        files_scanned,
        scan_history_enabled,
        commits_scanned,
      ] = params;
      memDb.scanHistory.push({
        id,
        user_id,
        source_type,
        project_name,
        created_at,
        status,
        critical_count,
        high_count,
        medium_count,
        low_count,
        total_findings,
        risk_score,
        files_scanned,
        scan_history_enabled,
        commits_scanned,
      });
      return { rows: [] };
    }

    if (normalized.startsWith('INSERT INTO scan_fingerprints')) {
      for (let i = 0; i < params.length; i += 9) {
        memDb.scanFingerprints.push({
          id: crypto.randomUUID(),
          scan_id: params[i],
          fingerprint: params[i + 1],
          rule_id: params[i + 2],
          rule_name: params[i + 3],
          severity: params[i + 4],
          file_path: params[i + 5],
          line: params[i + 6],
          masked_secret: params[i + 7],
          finding_status: params[i + 8],
        });
      }
      return { rows: [] };
    }

    if (normalized.startsWith('SELECT id, source_type, project_name, created_at')) {
      const [userId, limit] = params;
      const rows = memDb.scanHistory
        .filter((r) => r.user_id === userId)
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, limit);
      return { rows };
    }

    if (normalized.startsWith('SELECT id, user_id, source_type, project_name')) {
      const [scanId, userId] = params;
      return {
        rows: memDb.scanHistory.filter((r) => r.id === scanId && r.user_id === userId),
      };
    }

    if (normalized.startsWith('SELECT id, fingerprint, rule_id, rule_name')) {
      const [scanId] = params;
      return {
        rows: memDb.scanFingerprints.filter((f) => f.scan_id === scanId),
      };
    }

    if (normalized.includes('FROM finding_dismissals WHERE user_id = $1 AND project_name = $2')) {
      const [userId, projectName] = params;
      return {
        rows: memDb.dismissals.filter(
          (d) => d.user_id === userId && d.project_name === projectName
        ),
      };
    }

    if (normalized.includes('FROM finding_dismissals WHERE user_id = $1')) {
      const [userId] = params;
      return {
        rows: memDb.dismissals.filter((d) => d.user_id === userId),
      };
    }

    if (normalized.startsWith('INSERT INTO finding_dismissals')) {
      const [user_id, project_name, fingerprint, status, reason] = params;
      const existingIdx = memDb.dismissals.findIndex(
        (d) =>
          d.user_id === user_id &&
          d.project_name === project_name &&
          d.fingerprint === fingerprint
      );
      const record = {
        id: existingIdx >= 0 ? memDb.dismissals[existingIdx].id : crypto.randomUUID(),
        user_id,
        project_name,
        fingerprint,
        status,
        reason,
        created_at: new Date().toISOString(),
      };
      if (existingIdx >= 0) {
        memDb.dismissals[existingIdx] = record;
      } else {
        memDb.dismissals.push(record);
      }
      return { rows: [record] };
    }

    if (normalized.startsWith('DELETE FROM finding_dismissals')) {
      const [dismissalId, userId] = params;
      const idx = memDb.dismissals.findIndex(
        (d) => d.id === dismissalId && d.user_id === userId
      );
      if (idx === -1) return { rows: [] };
      const [removed] = memDb.dismissals.splice(idx, 1);
      return { rows: [removed] };
    }

    return { rows: [] };
  }),
  withTransaction: vi.fn(),
  getPool: vi.fn(),
  closePool: vi.fn(),
  hashIp: vi.fn(() => 'test-ip-hash'),
}));

import { app } from '../src/index.js';
import { computeFindingFingerprint } from '../src/scanner/scanner.js';
import { scanStore } from '../src/store/scanStore.js';

const USER_A_ID = '11111111-1111-4111-8111-111111111111';
const USER_B_ID = '22222222-2222-4222-8222-222222222222';
const ADMIN_ID = '33333333-3333-4333-8333-333333333333';

const RAW_AWS_KEY = 'AKIA' + 'FAKE99887766TST1';
const RAW_GITHUB_PAT = 'ghp_' + 'HistoryTestFakeToken1234567890abcdef12';
const RAW_STRIPE_KEY = 'sk_' + 'test_' + 'HistoryStripeFake9876543210abcd';

describe('Scan History, Rescan Comparison & Dismissal Management', () => {
  const jwtSecret = 'vitest-' + 'history-suite-secret';
  const fpSecret = 'vitest-' + 'fingerprint-hmac-secret';
  const origJwt = process.env.JWT_SECRET;
  const origFp = process.env.FINGERPRINT_SECRET;

  beforeAll(() => {
    process.env.JWT_SECRET = jwtSecret;
    process.env.FINGERPRINT_SECRET = fpSecret;
  });

  afterAll(() => {
    if (origJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = origJwt;
    if (origFp === undefined) delete process.env.FINGERPRINT_SECRET;
    else process.env.FINGERPRINT_SECRET = origFp;
  });

  beforeEach(() => {
    memDb.scanHistory.length = 0;
    memDb.scanFingerprints.length = 0;
    memDb.dismissals.length = 0;
    scanStore.clear();
  });

  function signToken(id, role = 'user') {
    return jwt.sign({ sub: id, role, email: `${role}-${id.slice(0, 4)}@example.com` }, jwtSecret, {
      expiresIn: '1h',
    });
  }

  it('computes HMAC-SHA256 fingerprints that never reveal the raw secret and vary by FINGERPRINT_SECRET', () => {
    const fp1 = computeFindingFingerprint('aws-access-key-id', RAW_AWS_KEY);
    expect(fp1).toMatch(/^[a-f0-9]{64}$/);
    expect(fp1).not.toContain('AKIA');
    expect(fp1).not.toContain('FAKE');

    process.env.FINGERPRINT_SECRET = 'vitest-' + 'different-secret';
    const fp2 = computeFindingFingerprint('aws-access-key-id', RAW_AWS_KEY);
    expect(fp2).toMatch(/^[a-f0-9]{64}$/);
    expect(fp2).not.toBe(fp1);

    process.env.FINGERPRINT_SECRET = fpSecret;
  });

  it('enforces authentication and strict per-user isolation on history and dismissals (including admins)', async () => {
    const unauth = await request(app).get('/api/history');
    expect(unauth.status).toBe(401);

    const tokenA = signToken(USER_A_ID, 'user');
    const tokenB = signToken(USER_B_ID, 'user');
    const tokenAdmin = signToken(ADMIN_ID, 'admin');

    const scanRes = await request(app)
      .post('/api/scan/text')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'app-config.js',
        content: `const awsKey = "${RAW_AWS_KEY}";`,
      });
    expect(scanRes.status).toBe(200);
    const scanId = scanRes.body.data.scanId;
    const fp = scanRes.body.data.findings[0].fingerprint;

    // Never store raw secrets anywhere in DB records
    expect(JSON.stringify(memDb)).not.toContain(RAW_AWS_KEY);

    // User A sees their history list and detail
    const listA = await request(app)
      .get('/api/history')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    expect(listA.body.data.scans).toHaveLength(1);
    expect(listA.body.data.scans[0].id).toBe(scanId);

    const detailA = await request(app)
      .get(`/api/history/${scanId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(detailA.status).toBe(200);
    expect(detailA.body.data.findings).toHaveLength(1);
    expect(JSON.stringify(detailA.body)).not.toContain(RAW_AWS_KEY);

    // User B and Admin cannot read User A's history or scan detail
    const listB = await request(app)
      .get('/api/history')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.data.scans).toHaveLength(0);

    const detailB = await request(app)
      .get(`/api/history/${scanId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(detailB.status).toBe(404);

    const detailAdmin = await request(app)
      .get(`/api/history/${scanId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(detailAdmin.status).toBe(404);

    // User A creates a dismissal; User B cannot delete it
    const disRes = await request(app)
      .post('/api/dismissals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectName: 'app-config.js',
        fingerprint: fp,
        status: 'false_positive',
        reason: 'Mock credential',
      });
    expect(disRes.status).toBe(200);
    const dismissalId = disRes.body.data.dismissal.id;

    const delB = await request(app)
      .delete(`/api/dismissals/${dismissalId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delB.status).toBe(404);

    const listDisB = await request(app)
      .get('/api/dismissals')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listDisB.status).toBe(200);
    expect(listDisB.body.data.dismissals).toHaveLength(0);
  });

  it('computes accurate New, Resolved, Unchanged lists and risk score delta on rescan', async () => {
    const tokenA = signToken(USER_A_ID, 'user');

    // First scan of repo.env: AWS + GitHub PAT
    const scan1 = await request(app)
      .post('/api/scan/text')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'service-config.js',
        content: `const aws = "${RAW_AWS_KEY}";\nconst gh = "${RAW_GITHUB_PAT}";`,
      });
    expect(scan1.status).toBe(200);
    expect(scan1.body.data.comparison.hasPreviousScan).toBe(false);
    const awsFp = scan1.body.data.findings.find((f) => f.ruleId === 'aws-access-key-id').fingerprint;
    const ghFp = scan1.body.data.findings.find((f) => f.ruleId === 'github-token').fingerprint;

    // Wait a tick so timestamps order reliably if needed
    await new Promise((r) => setTimeout(r, 15));

    // Second scan of same project: AWS resolved, GitHub unchanged, Stripe key newly introduced
    const scan2 = await request(app)
      .post('/api/scan/text')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'service-config.js',
        content: `const gh = "${RAW_GITHUB_PAT}";\nconst st = "${RAW_STRIPE_KEY}";`,
      });
    expect(scan2.status).toBe(200);

    const comp = scan2.body.data.comparison;
    expect(comp.hasPreviousScan).toBe(true);
    expect(comp.counts).toEqual({ new: 1, resolved: 1, unchanged: 1 });

    expect(comp.resolvedFindings.map((f) => f.fingerprint)).toEqual([awsFp]);
    expect(comp.unchangedFindings.map((f) => f.fingerprint)).toEqual([ghFp]);
    expect(comp.newFindings).toHaveLength(1);
    expect(comp.newFindings[0].ruleId).toBe('stripe-secret-key');
    expect(typeof comp.riskScoreDelta).toBe('number');
  });

  it('persists false_positive/accepted_risk dismissals, excludes them from activeRiskScore, and restores them cleanly', async () => {
    const tokenA = signToken(USER_A_ID, 'user');

    const scanRes = await request(app)
      .post('/api/scan/text')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'dismiss-test.js',
        content: `const gh = "${RAW_GITHUB_PAT}";`,
      });
    expect(scanRes.status).toBe(200);
    const { scanId, projectName, findings } = scanRes.body.data;
    const fp = findings[0].fingerprint;

    // Dismiss as accepted_risk with reason
    const createRes = await request(app)
      .post('/api/dismissals')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        projectName,
        fingerprint: fp,
        status: 'accepted_risk',
        reason: 'Scoped to ephemeral sandbox',
      });
    expect(createRes.status).toBe(200);
    const dismissal = createRes.body.data.dismissal;
    expect(dismissal.status).toBe('accepted_risk');
    expect(dismissal.reason).toBe('Scoped to ephemeral sandbox');

    // History detail reflects activeRiskScore = 0 while recorded riskScore stays intact
    const detail1 = await request(app)
      .get(`/api/history/${scanId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(detail1.status).toBe(200);
    expect(detail1.body.data.scan.riskScore).toBeGreaterThan(0);
    expect(detail1.body.data.scan.activeRiskScore).toBe(0);
    expect(detail1.body.data.findings[0].dismissal.id).toBe(dismissal.id);

    // Restore dismissal
    const delRes = await request(app)
      .delete(`/api/dismissals/${dismissal.id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(200);

    const detail2 = await request(app)
      .get(`/api/history/${scanId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(detail2.status).toBe(200);
    expect(detail2.body.data.scan.activeRiskScore).toBe(detail2.body.data.scan.riskScore);
    expect(detail2.body.data.findings[0].dismissal).toBeNull();
  });
});
