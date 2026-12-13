import AdmZip from 'adm-zip';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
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
      .attach('file', sampleZipPath);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const bodyStr = JSON.stringify(res.body);
    for (const rawSecret of RAW_FAKE_SECRETS) {
      expect(bodyStr).not.toContain(rawSecret);
    }

    const { scanId, findings } = res.body.data;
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

    // Verify stored scan retrieval & report downloads
    const getRes = await request(app).get(`/api/scan/${scanId}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.scanId).toBe(scanId);

    const jsonReport = await request(app).get(`/api/scan/${scanId}/report.json`);
    expect(jsonReport.status).toBe(200);
    for (const rawSecret of RAW_FAKE_SECRETS) {
      expect(jsonReport.text).not.toContain(rawSecret);
    }

    const mdReport = await request(app).get(`/api/scan/${scanId}/report.md`);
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
      .send({ repoUrl });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('returns 404 for unknown scanId', async () => {
    const res = await request(app).get('/api/scan/non-existent-scan-id');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
