import AdmZip from 'adm-zip';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/db/index.js', () => ({
  query: vi.fn().mockRejectedValue(Object.assign(new Error('No DB in dep tests'), { statusCode: 503 })),
  withTransaction: vi.fn(),
  getPool: vi.fn(),
  closePool: vi.fn(),
  hashIp: vi.fn(() => 'test-ip-hash'),
}));

import { app } from '../src/index.js';
import {
  extractDependenciesFromFiles,
  scanDependenciesWithOsv,
} from '../src/scanner/dependencies.js';
import { scanStore } from '../src/store/scanStore.js';
import { escapeCsvCell, formatCsvReport } from '../src/utils/exportCsv.js';

const FAKE_AWS = 'AKIA' + 'FAKE99887766TST2';
const FAKE_STRIPE = 'sk_' + 'live_' + 'DepExportTestStripeSecret9876543210';

describe('Dependency Vulnerability Scanner & Exports', () => {
  const testJwtSecret = 'vitest-' + 'dep-export-secret';
  const origJwt = process.env.JWT_SECRET;

  beforeAll(() => {
    process.env.JWT_SECRET = testJwtSecret;
  });

  afterAll(() => {
    if (origJwt === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = origJwt;
  });

  afterEach(() => {
    vi.restoreAllMocks();
    scanStore.clear();
  });

  it('parses package.json, package-lock.json, requirements.txt, and pom.xml while ignoring node_modules', () => {
    const { manifestsFound, packages } = extractDependenciesFromFiles([
      {
        path: 'package.json',
        content: JSON.stringify({
          dependencies: { lodash: '^4.17.20', localPkg: 'workspace:*' },
          devDependencies: { express: '~4.18.2' },
        }),
      },
      {
        path: 'package-lock.json',
        content: JSON.stringify({
          lockfileVersion: 3,
          packages: {
            '': { name: 'demo', version: '1.0.0' },
            'node_modules/minimist': { version: '1.2.5' },
          },
        }),
      },
      {
        path: 'backend/requirements.txt',
        content: [
          '# Core dependencies',
          'requests[security]==2.28.1 ; python_version >= "3.8"',
          'Flask==2.2.2 # web framework',
          '-r base.txt',
        ].join('\n'),
      },
      {
        path: 'java/pom.xml',
        content: `
          <project>
            <properties>
              <log4j.version>2.14.1</log4j.version>
            </properties>
            <dependencies>
              <dependency>
                <groupId>org.apache.logging.log4j</groupId>
                <artifactId>log4j-core</artifactId>
                <version>\${log4j.version}</version>
              </dependency>
            </dependencies>
          </project>
        `,
      },
      {
        path: 'node_modules/nested/package.json',
        content: JSON.stringify({ dependencies: { evilNested: '0.0.1' } }),
      },
    ]);

    expect(manifestsFound).toHaveLength(4);
    expect(manifestsFound).not.toContain('node_modules/nested/package.json');

    expect(packages).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'lodash', ecosystem: 'npm', version: '4.17.20' }),
        expect.objectContaining({ name: 'express', ecosystem: 'npm', version: '4.18.2' }),
        expect.objectContaining({ name: 'minimist', ecosystem: 'npm', version: '1.2.5' }),
        expect.objectContaining({ name: 'requests', ecosystem: 'PyPI', version: '2.28.1' }),
        expect.objectContaining({ name: 'Flask', ecosystem: 'PyPI', version: '2.2.2' }),
        expect.objectContaining({
          name: 'org.apache.logging.log4j:log4j-core',
          ecosystem: 'Maven',
          version: '2.14.1',
        }),
      ])
    );
    expect(packages.some((p) => p.name === 'evilNested')).toBe(false);
  });

  it('queries OSV.dev with package metadata only and parses advisories + fixed versions', async () => {
    const fetchMock = vi.fn(async (url, init) => {
      expect(url).toBe('https://api.osv.dev/v1/querybatch');
      const sentBody = JSON.parse(init.body);

      // Must contain ONLY package { name, ecosystem } and version
      for (const q of sentBody.queries) {
        expect(Object.keys(q).sort()).toEqual(['package', 'version']);
        expect(Object.keys(q.package).sort()).toEqual(['ecosystem', 'name']);
      }

      return {
        ok: true,
        status: 200,
        json: async () => ({
          results: [
            {
              vulns: [
                {
                  id: 'GHSA-jf85-cpcp-j695',
                  summary: 'Prototype Pollution in lodash',
                  database_specific: { severity: 'HIGH' },
                  affected: [
                    {
                      package: { name: 'lodash', ecosystem: 'npm' },
                      ranges: [{ type: 'SEMVER', events: [{ introduced: '0' }, { fixed: '4.17.21' }] }],
                    },
                  ],
                },
              ],
            },
            { vulns: [] },
          ],
        }),
      };
    });

    const result = await scanDependenciesWithOsv(
      [
        {
          path: 'package.json',
          content: JSON.stringify({
            dependencies: {
              lodash: '^4.17.20',
              express: '4.19.2',
            },
          }),
        },
        {
          path: 'secret.js',
          content: `const k = "${FAKE_AWS}";`,
        },
      ],
      { fetchImpl: fetchMock }
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestPayloadStr = fetchMock.mock.calls[0][1].body;
    expect(requestPayloadStr).not.toContain(FAKE_AWS);
    expect(requestPayloadStr).not.toContain('secret.js');

    expect(result.status).toBe('completed');
    expect(result.packagesChecked).toBe(2);
    expect(result.countsBySeverity.HIGH).toBe(1);
    expect(result.findings).toHaveLength(1);
    expect(result.findings[0]).toMatchObject({
      packageName: 'lodash',
      ecosystem: 'npm',
      installedVersion: '4.17.20',
      advisoryId: 'GHSA-jf85-cpcp-j695',
      advisoryUrl: 'https://osv.dev/vulnerability/GHSA-jf85-cpcp-j695',
      severity: 'HIGH',
      fixedVersion: '4.17.21',
    });
  });

  it('handles OSV rate-limiting/outage cleanly while preserving secret scan results', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 429,
      json: async () => ({ message: 'rate limited' }),
    });

    const zip = new AdmZip();
    zip.addFile(
      'app/package.json',
      Buffer.from(JSON.stringify({ dependencies: { lodash: '4.17.20' } }), 'utf8')
    );
    zip.addFile('app/config.js', Buffer.from(`export const stripe = "${FAKE_STRIPE}";`, 'utf8'));

    const token = jwt.sign(
      { sub: 'dep-test-user-1', role: 'user' },
      testJwtSecret,
      { expiresIn: '1h' }
    );

    const res = await request(app)
      .post('/api/scan/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('scanDependencies', 'true')
      .attach('file', zip.toBuffer(), 'sample-app.zip');

    expect(res.status).toBe(200);
    const data = res.body.data;
    // Secret finding preserved
    expect(data.findings.length).toBeGreaterThanOrEqual(1);
    expect(JSON.stringify(data)).not.toContain(FAKE_STRIPE);

    // Clear OSV error returned
    expect(data.dependencyScan.enabled).toBe(true);
    expect(data.dependencyScan.status).toBe('error');
    expect(data.dependencyScan.error).toMatch(/rate limit/i);
  });

  it('escapes CSV formula injection prefixes (=, +, -, @) and quotes/commas properly', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('-SUM(A1:A2)')).toBe("'-SUM(A1:A2)");
    expect(escapeCsvCell('@SUM(1,2)')).toBe('"\'@SUM(1,2)"');
    expect(escapeCsvCell('safe, "quoted" cell')).toBe('"safe, ""quoted"" cell"');

    const csv = formatCsvReport({
      scanId: '11111111-1111-4111-8111-111111111111',
      projectName: '=evil-project',
      source: { type: 'zip', name: 'demo.zip' },
      createdAt: '2026-12-15T00:00:00Z',
      riskScore: 45,
      grade: 'Medium risk',
      stats: { filesScanned: 2, countsBySeverity: { CRITICAL: 1, HIGH: 1, MEDIUM: 0, LOW: 0 } },
      findings: [
        {
          ruleId: 'aws-access-key-id',
          ruleName: 'AWS Access Key ID',
          severity: 'CRITICAL',
          file: '+inject.js',
          line: 3,
          status: 'current',
          maskedSecret: 'AKIA****TST2',
          remediation: { steps: ['-Rotate the exposed credential'] },
        },
      ],
      dependencyScan: {
        enabled: true,
        findings: [
          {
            packageName: 'lodash',
            ecosystem: 'npm',
            installedVersion: '4.17.20',
            advisoryId: 'GHSA-jf85-cpcp-j695',
            advisoryUrl: 'https://osv.dev/vulnerability/GHSA-jf85-cpcp-j695',
            severity: 'HIGH',
            fixedVersion: '4.17.21',
            manifestFile: 'package.json',
          },
        ],
      },
    });

    expect(csv).toContain("'=evil-project");
    expect(csv).toContain("'+inject.js");
    expect(csv).toContain("'-Rotate the exposed credential");
    expect(csv).toContain('GHSA-jf85-cpcp-j695');
    expect(csv).toContain('lodash (package.json)');
  });

  it('includes dependency findings in JSON/Markdown/CSV exports and never leaks a complete secret', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        results: [
          {
            vulns: [
              {
                id: 'GHSA-test-0001',
                summary: 'Test vulnerability',
                database_specific: { severity: 'CRITICAL' },
                affected: [
                  {
                    package: { name: 'lodash', ecosystem: 'npm' },
                    ranges: [{ events: [{ fixed: '4.17.21' }] }],
                  },
                ],
              },
            ],
          },
        ],
      }),
    });

    const zip = new AdmZip();
    zip.addFile(
      'package-lock.json',
      Buffer.from(
        JSON.stringify({
          lockfileVersion: 3,
          packages: { 'node_modules/lodash': { version: '4.17.20' } },
        }),
        'utf8'
      )
    );
    zip.addFile('config.js', Buffer.from(`const s = "${FAKE_STRIPE}";`, 'utf8'));

    const token = jwt.sign(
      { sub: 'dep-test-user-2', role: 'user' },
      testJwtSecret,
      { expiresIn: '1h' }
    );

    const createRes = await request(app)
      .post('/api/scan/upload')
      .set('Authorization', `Bearer ${token}`)
      .field('scanDependencies', 'true')
      .attach('file', zip.toBuffer(), 'lockfile-test.zip');

    expect(createRes.status).toBe(200);
    const { scanId, dependencyScan, riskScore } = createRes.body.data;
    expect(dependencyScan.findings).toHaveLength(1);
    expect(riskScore).toBeGreaterThanOrEqual(50);

    const [jsonRes, mdRes, csvRes] = await Promise.all([
      request(app).get(`/api/scan/${scanId}/report.json`).set('Authorization', `Bearer ${token}`),
      request(app).get(`/api/scan/${scanId}/report.md`).set('Authorization', `Bearer ${token}`),
      request(app).get(`/api/scan/${scanId}/report.csv`).set('Authorization', `Bearer ${token}`),
    ]);

    expect(jsonRes.status).toBe(200);
    expect(mdRes.status).toBe(200);
    expect(csvRes.status).toBe(200);

    for (const bodyText of [jsonRes.text, mdRes.text, csvRes.text]) {
      expect(bodyText).toContain('GHSA-test-0001');
      expect(bodyText).toContain('4.17.21');
      expect(bodyText).not.toContain(FAKE_STRIPE);
      expect(bodyText).not.toContain('DepExportTestStripeSecret');
    }
  });
});
