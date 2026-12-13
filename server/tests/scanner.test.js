import AdmZip from 'adm-zip';
import { describe, expect, it } from 'vitest';
import { maskSecret } from '../src/scanner/mask.js';
import { scanFiles, scanText } from '../src/scanner/scanner.js';
import { extractZipFromBuffer } from '../src/sources/zip.js';
import { calculateRiskScore } from '../src/utils/riskScore.js';

describe('Scanner Core & False-Positive Controls', () => {
  it('masks secrets so the full raw secret is never exposed', () => {
    const rawAws = 'AKIA' + 'FAKE99887766TEST';
    const findings = scanText(`const key = "${rawAws}";`, 'aws.js');
    expect(findings).toHaveLength(1);
    expect(findings[0].maskedSecret).not.toBe(rawAws);
    expect(findings[0].maskedSecret).toMatch(/^AKIA\*+TEST$/);
    expect(findings[0].preview).not.toContain(rawAws);
    expect(JSON.stringify(findings)).not.toContain(rawAws);
  });

  it('masks only the password portion of database URLs', () => {
    const rawUrl = 'postgres://' + 'admin:SuperSecretPass99!@db.internal:5432/app';
    const masked = maskSecret(rawUrl, 'database-url');
    expect(masked).toContain('postgres://admin:');
    expect(masked).toContain('@db.internal:5432/app');
    expect(masked).not.toContain('SuperSecretPass99!');
  });

  it('ignores placeholder values', () => {
    const code = `
      const a = "your_api_key_here";
      const b = "${'AKIA' + 'EXAMPLE000000000'}";
      const c = "${'ghp_' + 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'}";
      const d = "changeme_secret_value";
      const e = process.env.MY_SECRET;
      const f = "aaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    `;
    const findings = scanText(code, 'config.js');
    expect(findings).toHaveLength(0);
  });

  it('respects inline leaklens:ignore suppression comments', () => {
    const code = `
      const ignored = "${'AKIA' + 'FAKE11223344IGNR'}"; // leaklens:ignore
      const detected = "${'AKIA' + 'FAKE55667788REAL'}";
    `;
    const findings = scanText(code, 'config.js');
    expect(findings).toHaveLength(1);
    expect(findings[0].line).toBe(3);
  });

  it('deduplicates identical secrets in the same file', () => {
    const raw = 'AKIA' + 'FAKE99887766TEST';
    const code = `const first = "${raw}";\nconst second = "${raw}";\n`;
    const findings = scanText(code, 'dup.js');
    expect(findings).toHaveLength(1);
  });

  it('flags high-entropy random strings but ignores normal English sentences', () => {
    const code = `
      const encryptionKey = "x9K2mPq8Vz4Rt7Wn1Yb6Jc3Hf5Ld0Gs8Qa2Zv4Xp";
      const randomBlob = "m8P4qRz9Vx2Kt6Wn3Yb7Jc1Hf0Ld5Gs8Qa4Zv2Xp";
      const normalText = "The quick brown fox jumps over the lazy dog in the park today.";
    `;
    const findings = scanText(code, 'entropy.js');
    expect(findings).toHaveLength(2);
    expect(findings[0].ruleId).toBe('high-entropy-string');
    expect(findings[0].severity).toBe('MEDIUM');
    expect(findings[0].likelyFalsePositive).toBe(false);
    expect(findings[1].ruleId).toBe('high-entropy-string');
    expect(findings[1].severity).toBe('LOW');
    expect(findings[1].likelyFalsePositive).toBe(true);
  });

  it('regression: does not flag CAPTCHA charset or sequential alphabets as secrets', () => {
    const captchaLine =
      "const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';";
    expect(scanText(captchaLine, 'captcha.js')).toHaveLength(0);

    const otherCharsets = `
      const charset = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
      const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
      const allowedLetters = "zyxwvutsrqponmlkjihgfedcba9876543210";
      const pool = "0123456789abcdefghijklmnopqrstuv";
    `;
    expect(scanText(otherCharsets, 'utils.js')).toHaveLength(0);
  });

  it('tailors remediation with real variable name and runtime-specific guidance', () => {
    const htmlFindings = scanText(
      '<script>\nconst MM_DEFAULT_PASSWORD = "SuperHardcodedPass99!";\n</script>',
      'Mentor_Metrics-main/login.html'
    );
    expect(htmlFindings).toHaveLength(1);
    const htmlRem = htmlFindings[0].remediation;
    expect(htmlRem.runtime).toBe('browser');
    expect(htmlRem.variableName).toBe('MM_DEFAULT_PASSWORD');
    expect(htmlRem.browserNote).toMatch(/process\.env does not exist in the browser/i);
    expect(htmlRem.browserNote).toMatch(/visible/i);
    expect(htmlRem.codeFix.before).toContain('MM_DEFAULT_PASSWORD');
    expect(htmlRem.codeFix.after).toContain('MM_DEFAULT_PASSWORD');
    expect(htmlRem.codeFix.after).toContain('/api/');
    expect(htmlRem.codeFix.envExample).toContain('MM_DEFAULT_PASSWORD=');
    expect(htmlRem.steps).toHaveLength(5);

    const pyFindings = scanText(
      'MM_DEFAULT_PASSWORD = "SuperHardcodedPass99!"',
      'backend/auth.py'
    );
    expect(pyFindings).toHaveLength(1);
    expect(pyFindings[0].remediation.runtime).toBe('python');
    expect(pyFindings[0].remediation.codeFix.after).toContain(
      'os.environ["MM_DEFAULT_PASSWORD"]'
    );
    expect(pyFindings[0].remediation.codeFix.envExample).toContain('MM_DEFAULT_PASSWORD=');

    const nodeFindings = scanText(
      'const MM_DEFAULT_PASSWORD = "SuperHardcodedPass99!";',
      'server/auth.js'
    );
    expect(nodeFindings).toHaveLength(1);
    expect(nodeFindings[0].remediation.runtime).toBe('node');
    expect(nodeFindings[0].remediation.codeFix.after).toContain(
      'process.env.MM_DEFAULT_PASSWORD'
    );
  });

  it('recursively scans nested zips, detects password & AKIAIOSFODNN7EXAMPLE, and skips CAPTCHA charset', () => {
    const paddingLines = Array.from({ length: 204 }, (_, i) => `// line ${i + 1}`).join('\n');
    const loginHtml = `${paddingLines}\nconst MM_DEFAULT_PASSWORD = "MentorMetricsSecret99!";\n`;

    const innerZip = new AdmZip();
    innerZip.addFile('Mentor_Metrics-main/login.html', Buffer.from(loginHtml, 'utf8'));
    innerZip.addFile(
      'Mentor_Metrics-main/captcha.js',
      Buffer.from("const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';", 'utf8')
    );

    const outerZip = new AdmZip();
    outerZip.addFile('Mentor_Metrics-main.zip', innerZip.toBuffer());
    outerZip.addFile(
      'aws.js',
      Buffer.from('const awsKey = "' + 'AKIA' + 'IOSFODNN7EXAMPLE";', 'utf8')
    );

    const { files } = extractZipFromBuffer(outerZip.toBuffer(), {
      archiveName: 'Mentor-leetcode-sync.zip',
    });
    const { findings } = scanFiles(files);

    expect(findings).toHaveLength(2);

    const passwordFinding = findings.find((f) => f.file.includes('login.html'));
    expect(passwordFinding).toBeDefined();
    expect(passwordFinding.file).toBe(
      'Mentor-leetcode-sync.zip > Mentor_Metrics-main.zip > Mentor_Metrics-main/login.html'
    );
    expect(passwordFinding.line).toBe(205);
    expect(passwordFinding.remediation.variableName).toBe('MM_DEFAULT_PASSWORD');
    expect(passwordFinding.remediation.runtime).toBe('browser');

    const awsFinding = findings.find((f) => f.ruleId === 'aws-access-key-id');
    expect(awsFinding).toBeDefined();
    expect(awsFinding.severity).toBe('CRITICAL');
    expect(awsFinding.maskedSecret).toBe('AKIA************MPLE');

    // CAPTCHA charset line inside nested zip must not be flagged
    expect(findings.some((f) => f.file.includes('captcha.js'))).toBe(false);
  });

  it('stops extracting nested archives beyond depth 3', () => {
    const level4 = new AdmZip();
    level4.addFile('deep.js', Buffer.from('const key = "' + 'AKIA' + 'FAKE111122223333";'));
    const level3 = new AdmZip();
    level3.addFile('l4.zip', level4.toBuffer());
    const level2 = new AdmZip();
    level2.addFile('l3.zip', level3.toBuffer());
    const level1 = new AdmZip();
    level1.addFile('l2.zip', level2.toBuffer());
    const rootZip = new AdmZip();
    rootZip.addFile('l1.zip', level1.toBuffer());

    const { files, preSkippedCount } = extractZipFromBuffer(rootZip.toBuffer(), {
      archiveName: 'root.zip',
    });
    expect(files).toHaveLength(0);
    expect(preSkippedCount).toBe(1);
  });

  it('marks findings in test files with inTestFile: true and downgrades severity by one level', () => {
    const { findings } = scanFiles([
      {
        path: 'tests/fixtures/auth.test.js',
        content: 'export const token = "' + 'ghp_' + 'LeakLensTestFixtureToken1234567890abcdef";',
      },
    ]);
    expect(findings).toHaveLength(1);
    expect(findings[0].inTestFile).toBe(true);
    expect(findings[0].severity).toBe('HIGH'); // CRITICAL downgraded to HIGH
  });

  it('skips node_modules and lockfiles', () => {
    const { findings, stats } = scanFiles([
      {
        path: 'node_modules/pkg/index.js',
        content: 'const key = "' + 'AKIA' + 'FAKE99887766TEST";',
      },
      {
        path: 'package-lock.json',
        content: '{"token": "' + 'ghp_' + 'LeakLensFakeToken9876543210abcdefghijkl"}',
      },
      {
        path: 'src/app.js',
        content: 'console.log("clean");',
      },
    ]);
    expect(findings).toHaveLength(0);
    expect(stats.filesScanned).toBe(1);
    expect(stats.filesSkipped).toBe(2);
  });

  it('computes risk score and grades accurately', () => {
    expect(calculateRiskScore({ CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 })).toEqual({
      riskScore: 0,
      grade: 'Clean',
    });
    expect(calculateRiskScore({ CRITICAL: 0, HIGH: 1, MEDIUM: 1, LOW: 0 })).toEqual({
      riskScore: 14,
      grade: 'Low risk',
    });
    expect(calculateRiskScore({ CRITICAL: 1, HIGH: 1, MEDIUM: 0, LOW: 0 })).toEqual({
      riskScore: 35,
      grade: 'Medium risk',
    });
    expect(calculateRiskScore({ CRITICAL: 3, HIGH: 2, MEDIUM: 0, LOW: 0 })).toEqual({
      riskScore: 95,
      grade: 'High risk',
    });
  });
});
