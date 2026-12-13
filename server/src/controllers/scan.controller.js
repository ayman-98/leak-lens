import crypto from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../config.js';
import { getPublicRules } from '../scanner/rules.js';
import { scanFiles } from '../scanner/scanner.js';
import { fetchGitHubRepoFiles } from '../sources/github.js';
import { extractZipFromBuffer } from '../sources/zip.js';
import { scanStore } from '../store/scanStore.js';

const textScanSchema = z.object({
  content: z
    .string({ required_error: 'Code content is required.' })
    .min(1, 'Code content cannot be empty.')
    .refine(
      (val) => Buffer.byteLength(val, 'utf8') <= config.maxTextBytes,
      'Pasted code exceeds the 500 KB limit.'
    ),
  filename: z
    .string()
    .trim()
    .max(255, 'Filename is too long.')
    .optional()
    .default('snippet.txt'),
});

const githubScanSchema = z.object({
  repoUrl: z
    .string({ required_error: 'GitHub repository URL is required.' })
    .trim()
    .min(1, 'GitHub repository URL is required.'),
});

function sanitizeFilename(rawName) {
  const cleaned = String(rawName || 'snippet.txt')
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .split('/')
    .filter((seg) => seg && seg !== '.' && seg !== '..')
    .join('/');
  return cleaned || 'snippet.txt';
}

function buildAndStoreScanResult({ source, files, preSkippedCount = 0 }) {
  const { findings, riskScore, grade, stats } = scanFiles(files, { preSkippedCount });
  const scanId = crypto.randomUUID();
  const result = {
    scanId,
    source,
    createdAt: new Date().toISOString(),
    riskScore,
    grade,
    stats,
    findings,
  };
  scanStore.set(scanId, result);
  return result;
}

function formatMarkdownReport(result) {
  const { scanId, source, createdAt, riskScore, grade, stats, findings } = result;
  const lines = [
    `# LeakLens Secret Scan Report`,
    ``,
    `- **Scan ID:** \`${scanId}\``,
    `- **Source:** ${source.type.toUpperCase()} — \`${source.name}\``,
    `- **Scanned At:** ${createdAt}`,
    `- **Risk Score:** ${riskScore}/100 (**${grade}**)`,
    `- **Files Scanned:** ${stats.filesScanned} (Skipped: ${stats.filesSkipped})`,
    `- **Lines Scanned:** ${stats.linesScanned}`,
    `- **Duration:** ${stats.durationMs} ms`,
    ``,
    `## Severity Summary`,
    ``,
    `| Severity | Count |`,
    `|---|---|`,
    `| CRITICAL | ${stats.countsBySeverity.CRITICAL || 0} |`,
    `| HIGH | ${stats.countsBySeverity.HIGH || 0} |`,
    `| MEDIUM | ${stats.countsBySeverity.MEDIUM || 0} |`,
    `| LOW | ${stats.countsBySeverity.LOW || 0} |`,
    ``,
  ];

  if (findings.length === 0) {
    lines.push(
      `## Findings`,
      ``,
      `No secrets were detected in the scanned files. Note that automated scanners cannot guarantee 100% coverage.`,
      ``
    );
    return lines.join('\n');
  }

  lines.push(`## Findings (${findings.length})`, ``);
  lines.push(`| Severity | Rule | File | Line | Masked Secret | Test File |`);
  lines.push(`|---|---|---|---|---|---|`);
  for (const f of findings) {
    const safeFile = f.file.replace(/\|/g, '\\|');
    const safeMask = f.maskedSecret.replace(/\|/g, '\\|');
    lines.push(
      `| ${f.severity} | ${f.ruleName} | \`${safeFile}\` | ${f.line} | \`${safeMask}\` | ${f.inTestFile ? 'Yes' : 'No'} |`
    );
  }

  lines.push(``, `## Remediation Details`, ``);
  findings.forEach((f, idx) => {
    const fpTag = f.likelyFalsePositive ? ' (Likely false positive)' : '';
    lines.push(`### ${idx + 1}. [${f.severity}] ${f.ruleName}${fpTag} (\`${f.file}:${f.line}\`)`);
    lines.push(``);
    lines.push(`- **Masked Preview:** \`${f.preview}\``);
    if (f.remediation.browserNote) {
      lines.push(`- **Browser Security Note:** ${f.remediation.browserNote}`);
    }
    lines.push(`- **Provider Docs:** ${f.remediation.docsUrl}`);
    lines.push(`- **Recommended Steps:**`);
    for (const step of f.remediation.steps) {
      lines.push(`  1. ${step}`);
    }
    lines.push(``);
  });

  return lines.join('\n');
}

export function healthCheck(_req, res) {
  return res.json({ success: true, data: { status: 'ok' } });
}

export function listRules(_req, res) {
  return res.json({ success: true, data: getPublicRules() });
}

export function scanUploadedZip(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No ZIP file uploaded. Please attach a .zip archive under the "file" field.',
      });
    }

    const originalName = req.file.originalname || 'archive.zip';
    const ext = path.extname(originalName).toLowerCase();
    if (ext !== '.zip') {
      return res.status(400).json({
        success: false,
        message: 'Only .zip archives are supported.',
      });
    }

    const { files, preSkippedCount } = extractZipFromBuffer(req.file.buffer, {
      archiveName: path.basename(originalName),
    });
    const result = buildAndStoreScanResult({
      source: { type: 'zip', name: path.basename(originalName) },
      files,
      preSkippedCount,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export function scanTextSnippet(req, res, next) {
  try {
    const parsed = textScanSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid text scan input.';
      return res.status(400).json({ success: false, message: firstIssue });
    }

    const filename = sanitizeFilename(parsed.data.filename);
    const result = buildAndStoreScanResult({
      source: { type: 'text', name: filename },
      files: [{ path: filename, content: parsed.data.content }],
    });

    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export async function scanGitHubRepo(req, res, next) {
  try {
    const parsed = githubScanSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid GitHub URL.';
      return res.status(400).json({ success: false, message: firstIssue });
    }

    const { sourceName, files, preSkippedCount } = await fetchGitHubRepoFiles(
      parsed.data.repoUrl
    );
    const result = buildAndStoreScanResult({
      source: { type: 'github', name: sourceName },
      files,
      preSkippedCount,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export function getScanResult(req, res) {
  const { scanId } = req.params;
  const result = scanStore.get(scanId);
  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Scan result not found or expired.',
    });
  }
  return res.json({ success: true, data: result });
}

export function downloadJsonReport(req, res) {
  const { scanId } = req.params;
  const result = scanStore.get(scanId);
  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Scan result not found or expired.',
    });
  }

  const safeId = scanId.replace(/[^a-zA-Z0-9-]/g, '');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="leaklens-report-${safeId}.json"`);
  return res.send(JSON.stringify({ success: true, data: result }, null, 2));
}

export function downloadMarkdownReport(req, res) {
  const { scanId } = req.params;
  const result = scanStore.get(scanId);
  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Scan result not found or expired.',
    });
  }

  const safeId = scanId.replace(/[^a-zA-Z0-9-]/g, '');
  const markdown = formatMarkdownReport(result);
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="leaklens-report-${safeId}.md"`);
  return res.send(markdown);
}
