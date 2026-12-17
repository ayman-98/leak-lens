import AdmZip from 'adm-zip';
import jwt from 'jsonwebtoken';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db/index.js', () => ({
  query: vi.fn().mockRejectedValue(Object.assign(new Error('No DB in api tests'), { statusCode: 503 })),
  withTransaction: vi.fn(),
  getPool: vi.fn(),
  closePool: vi.fn(),
  hashIp: vi.fn(() => 'test-ip-hash'),
}));

import { app } from '../src/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sampleZipPath = path.resolve(__dirname, '../../samples/vulnerable-app.zip');

const RAW_FAKE_SECRETS = [
  'AKIA' + 'FAKE99887766TEST',
  'FakeAwsSecretKey9988' + '7766554433221100ABCD',
  'ghp_' + 'LeakLensFakeToken9876543210abcdefghijkl',
  'AIza' + 'SyFakeKey9876543210AbCdEfGhIjKlMnOp',
  'sk_' + 'test_' + 'LeakLensFakeStripeKey9876543210ab',
  'FakeDbPass9876!',
  'LeakLensFakeJwtSecret9876543210',
  'FakeSlackHookToken9876543210',
  'MIIEowIBAAKCAQEA0FakeKeyMaterial' + 'ForLeakLensTestingOnly0123456789',
  'ghp_' + 'LeakLensTestFixtureToken1234567890abcdef',
  'AKIA' + 'FAKE11223344IGNR',
  'ghp_' + 'LeakLensNodeModulesIgnored1234567890abcd',
];

describe('LeakLens API', () => {
  const testJwtSecret = 'vitest-' + 'scan-ownership-secret';
  const originalJwtSecret = process.env.JWT_SECRET;
  let ownerToken = '';

  beforeAll(() => {
    process.env.JWT_SECRET = testJwtSecret;
    ownerToken = jwt.sign({ sub: 'primary-owner-uuid', role: 'user' }, testJwtSecret, {
      expiresIn: '1h',
    });
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  });
  it('GET /api/health returns status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { status: 'ok' } });
  });

  it('GET /api/rules returns detection rules list', async () => {
    const res = await request(app).get('/api/rules');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(20);
  });

  it('POST /api/scan/text scans pasted code and masks the secret', async () => {
    const fakeKey = 'AKIA' + 'FAKE111122223333';
    const res = await request(app)
      .post('/api/scan/text')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ content: `const key = "${fakeKey}";`, filename: 'aws.js' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { data } = res.body;
    expect(data.findings).toHaveLength(1);
    expect(data.findings[0].ruleId).toBe('aws-access-key-id');
    expect(data.findings[0].severity).toBe('CRITICAL');
    expect(JSON.stringify(res.body)).not.toContain(fakeKey);
  });

  it('POST /api/scan/upload scans sample vulnerable-app.zip accurately without exposing raw secrets', async () => {
    expect(fs.existsSync(sampleZipPath)).toBe(true);

    const res = await request(app)
      .post('/api/scan/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', sampleZipPath);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const bodyStr = JSON.stringify(res.body);
    for (const rawSecret of RAW_FAKE_SECRETS) {
      expect(bodyStr).not.toContain(rawSecret);
    }

    const { scanId, findings, guestToken } = res.body.data;
    expect(guestToken).toBeUndefined();
    const ruleIds = new Set(findings.map((f) => f.ruleId));

    expect(ruleIds.has('committed-env-file')).toBe(true);
    expect(ruleIds.has('database-url')).toBe(true);
    expect(ruleIds.has('supabase-jwt-secret')).toBe(true);
    expect(ruleIds.has('stripe-secret-key')).toBe(true);
    expect(ruleIds.has('aws-access-key-id')).toBe(true);
    expect(ruleIds.has('aws-secret-access-key')).toBe(true);
    expect(ruleIds.has('github-token')).toBe(true);
    expect(ruleIds.has('google-api-key')).toBe(true);
    expect(ruleIds.has('private-key-block')).toBe(true);
    expect(ruleIds.has('slack-webhook')).toBe(true);

    // Verify ignored/safe files produced zero findings
    expect(findings.some((f) => f.file.includes('safe.js'))).toBe(false);
    expect(findings.some((f) => f.file.includes('ignored.js'))).toBe(false);
    expect(findings.some((f) => f.file.includes('node_modules'))).toBe(false);

    // Verify test fixture file is flagged inTestFile and downgraded
    const testFinding = findings.find((f) => f.file.includes('tests/fixtures/data.js'));
    expect(testFinding).toBeDefined();
    expect(testFinding.inTestFile).toBe(true);
    expect(testFinding.severity).toBe('HIGH');

    // Verify stored scan retrieval & report downloads using owner JWT
    const getRes = await request(app)
      .get(`/api/scan/${scanId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.scanId).toBe(scanId);

    const jsonReport = await request(app)
      .get(`/api/scan/${scanId}/report.json`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(jsonReport.status).toBe(200);
    for (const rawSecret of RAW_FAKE_SECRETS) {
      expect(jsonReport.text).not.toContain(rawSecret);
    }

    const mdReport = await request(app)
      .get(`/api/scan/${scanId}/report.md`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(mdReport.status).toBe(200);
    expect(mdReport.text).toContain('# LeakLens Secret Scan Report');
    for (const rawSecret of RAW_FAKE_SECRETS) {
      expect(mdReport.text).not.toContain(rawSecret);
    }
  });

  it('rejects a zip-slip archive containing path traversal', async () => {
    const maliciousZip = new AdmZip();
    maliciousZip.addFile('evil.txt', Buffer.from('hacked'));
    // Force raw entryName with path traversal since AdmZip.addFile normalizes paths
    maliciousZip.getEntries()[0].entryName = '../../evil.txt';

    const res = await request(app)
      .post('/api/scan/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', maliciousZip.toBuffer(), 'malicious.zip');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message.toLowerCase()).toContain('unsafe archive entry');
  });

  it('rejects path traversal inside a nested zip archive', async () => {
    const innerZip = new AdmZip();
    innerZip.addFile('evil.txt', Buffer.from('hacked'));
    innerZip.getEntries()[0].entryName = '../evil.txt';

    const outerZip = new AdmZip();
    outerZip.addFile('nested.zip', innerZip.toBuffer());

    const res = await request(app)
      .post('/api/scan/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', outerZip.toBuffer(), 'outer.zip');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message.toLowerCase()).toContain('unsafe archive entry');
  });

  it('scans nested zip upload via API and returns full breadcrumb path', async () => {
    const innerZip = new AdmZip();
    innerZip.addFile(
      'Mentor_Metrics-main/login.html',
      Buffer.from('<script>const MM_DEFAULT_PASSWORD = "NestedSecretPass99!";</script>')
    );
    innerZip.addFile(
      'Mentor_Metrics-main/captcha.js',
      Buffer.from("const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';")
    );

    const outerZip = new AdmZip();
    outerZip.addFile('Mentor_Metrics-main.zip', innerZip.toBuffer());
    outerZip.addFile('config.js', Buffer.from('const k = "' + 'AKIA' + 'IOSFODNN7EXAMPLE";'));

    const res = await request(app)
      .post('/api/scan/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', outerZip.toBuffer(), 'Mentor-leetcode-sync.zip');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const { findings } = res.body.data;
    expect(findings).toHaveLength(2);
    expect(findings.some((f) => f.file.includes('Mentor-leetcode-sync.zip > Mentor_Metrics-main.zip > Mentor_Metrics-main/login.html'))).toBe(true);
    expect(findings.some((f) => f.ruleId === 'aws-access-key-id')).toBe(true);
    expect(findings.some((f) => f.file.includes('captcha.js'))).toBe(false);
    expect(JSON.stringify(res.body)).not.toContain('NestedSecretPass99!');
    expect(JSON.stringify(res.body)).not.toContain('AKIA' + 'IOSFODNN7EXAMPLE');
  });

  it('rejects non-zip uploads', async () => {
    const res = await request(app)
      .post('/api/scan/upload')
      .set('Authorization', `Bearer ${ownerToken}`)
      .attach('file', Buffer.from('hello world'), 'notes.txt');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it.each([
    'https://evil.com/a/b',
    'http://localhost:5050/api/health',
    'https://github.com/owner/repo?token=123',
    'http://github.com/octocat/Hello-World',
  ])('rejects invalid or unsafe GitHub URL: %s', async (repoUrl) => {
    const res = await request(app)
      .post('/api/scan/github')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ repoUrl });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 404 for unknown scanId when authenticated', async () => {
    const res = await request(app)
      .get('/api/scan/non-existent-scan-id')
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('enforces per-user scan ownership (user A only, 404 for user B and admin, 401 for unauthenticated)', async () => {
    const userAToken = jwt.sign({ sub: 'user-a-uuid', role: 'user' }, testJwtSecret, {
      expiresIn: '1h',
    });
    const userBToken = jwt.sign({ sub: 'user-b-uuid', role: 'user' }, testJwtSecret, {
      expiresIn: '1h',
    });
    const adminToken = jwt.sign({ sub: 'admin-uuid', role: 'admin' }, testJwtSecret, {
      expiresIn: '1h',
    });

    const createRes = await request(app)
      .post('/api/scan/text')
      .set('Authorization', `Bearer ${userAToken}`)
      .send({ content: `const k = "${'AKIA' + 'IOSFODNN7EXAMPLE'}";`, filename: 'owned.js' });

    expect(createRes.status).toBe(200);
    expect(createRes.body.data.guestToken).toBeUndefined();
    const { scanId } = createRes.body.data;

    // Owner (User A) can read scan & reports
    for (const route of [
      `/api/scan/${scanId}`,
      `/api/scan/${scanId}/report.json`,
      `/api/scan/${scanId}/report.md`,
      `/api/scan/${scanId}/report.csv`,
    ]) {
      const ownerRes = await request(app)
        .get(route)
        .set('Authorization', `Bearer ${userAToken}`);
      expect(ownerRes.status).toBe(200);

      // User B gets 404
      const otherUserRes = await request(app)
        .get(route)
        .set('Authorization', `Bearer ${userBToken}`);
      expect(otherUserRes.status).toBe(404);

      // Admin also gets 404 (cannot read another user's scan)
      const adminRes = await request(app)
        .get(route)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(adminRes.status).toBe(404);

      // Unauthenticated gets 401
      const unauthRes = await request(app).get(route);
      expect(unauthRes.status).toBe(401);
    }
  });

  it('rejects unauthenticated guest access to all scan endpoints while keeping health and rules public', async () => {
    const healthRes = await request(app).get('/api/health');
    expect(healthRes.status).toBe(200);

    const rulesRes = await request(app).get('/api/rules');
    expect(rulesRes.status).toBe(200);

    const textGuest = await request(app)
      .post('/api/scan/text')
      .send({ content: `const k = "${'sk_' + 'live_' + 'GuestOnlyKey1234567890abcdef'}";`, filename: 'guest.js' });
    expect(textGuest.status).toBe(401);

    const uploadGuest = await request(app)
      .post('/api/scan/upload')
      .attach('file', Buffer.from('PK\x03\x04guest'), 'guest.zip');
    expect(uploadGuest.status).toBe(401);

    const githubGuest = await request(app)
      .post('/api/scan/github')
      .send({ repoUrl: 'https://github.com/octocat/Hello-World' });
    expect(githubGuest.status).toBe(401);

    const readGuest = await request(app).get('/api/scan/00000000-0000-4000-8000-000000000000');
    expect(readGuest.status).toBe(401);
  });
});
