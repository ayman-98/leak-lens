import crypto from 'node:crypto';
import path from 'node:path';
import { z } from 'zod';
import { config } from '../config.js';
import { scanDependenciesWithOsv } from '../scanner/dependencies.js';
import { getPublicRules } from '../scanner/rules.js';
import { scanFilesAsync } from '../scanner/scanner.js';
import {
  listUserDismissals,
  normalizeProjectName,
  recordUserScanAndCompare,
} from '../services/historyService.js';
import { cloneAndScanGitHubHistory } from '../sources/gitHistory.js';
import { fetchGitHubRepoFiles } from '../sources/github.js';
import { extractZipFromBuffer } from '../sources/zip.js';
import { scanStore } from '../store/scanStore.js';
import { formatCsvReport } from '../utils/exportCsv.js';
import { calculateRiskScore } from '../utils/riskScore.js';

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
  scanDependencies: z.boolean().optional().default(false),
});

const githubScanSchema = z.object({
  repoUrl: z
    .string({ required_error: 'GitHub repository URL is required.' })
    .trim()
    .min(1, 'GitHub repository URL is required.'),
  scanHistory: z.boolean().optional().default(false),
  scanDependencies: z.boolean().optional().default(false),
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

function hashGuestToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest();
}

function isMatchingGuestToken(providedToken, expectedHashBuf) {
  if (!providedToken || !expectedHashBuf) return false;
  const providedBuf = hashGuestToken(providedToken);
  if (providedBuf.length !== expectedHashBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedHashBuf);
}

function authorizeScanAccess(req, scanId) {
  const entry = scanStore.getEntry(scanId);
  if (!entry) return null;

  if (entry.ownerId !== null) {
    if (!req.user?.id || req.user.id !== entry.ownerId) {
      return null;
    }
    return entry.result;
  }

  const guestToken = req.get('x-scan-token');
  if (!isMatchingGuestToken(guestToken, entry.guestTokenHash)) {
    return null;
  }
  return entry.result;
}

function emptyDependencyScan(enabled = false) {
  return {
    enabled,
    status: enabled ? 'completed' : 'disabled',
    error: null,
    manifestsFound: [],
    packagesChecked: 0,
    packagesSkipped: 0,
    truncated: false,
    countsBySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
    findings: [],
  };
}

function combineRiskScores(secretCounts = {}, depCounts = {}) {
  return calculateRiskScore({
    CRITICAL: (secretCounts.CRITICAL || 0) + (depCounts.CRITICAL || 0),
    HIGH: (secretCounts.HIGH || 0) + (depCounts.HIGH || 0),
    MEDIUM: (secretCounts.MEDIUM || 0) + (depCounts.MEDIUM || 0),
    LOW: (secretCounts.LOW || 0) + (depCounts.LOW || 0),
  });
}

async function storePrecomputedScanResult({
  ownerId = null,
  source,
  findings,
  riskScore,
  grade,
  stats,
  dependencyScan = null,
  scanHistory = false,
  commitsScanned = 0,
  historyTruncated = false,
  historyWarning = null,
  repoUrl = null,
  projectNameOverride = '',
}) {
  const depResult = dependencyScan || emptyDependencyScan(false);
  const hasDeps = depResult.enabled && (depResult.findings?.length || 0) > 0;
  const combinedRisk = hasDeps
    ? combineRiskScores(stats?.countsBySeverity, depResult.countsBySeverity)
    : { riskScore, grade };

  const scanId = crypto.randomUUID();
  const baseResult = {
    scanId,
    source,
    createdAt: new Date().toISOString(),
    riskScore: combinedRisk.riskScore,
    grade: combinedRisk.grade,
    stats,
    dependencyScan: depResult,
    scanHistory,
    commitsScanned,
    historyTruncated,
    historyWarning,
    repoUrl,
    findings,
  };

  const enriched = await recordUserScanAndCompare({
    userId: ownerId,
    result: baseResult,
    projectNameOverride,
  });

  let guestToken = null;
  let guestTokenHash = null;
  if (!ownerId) {
    guestToken = crypto.randomBytes(32).toString('hex');
    guestTokenHash = hashGuestToken(guestToken);
  }

  scanStore.set(scanId, enriched, { ownerId, guestTokenHash });
  return guestToken ? { ...enriched, guestToken } : enriched;
}

async function buildAndStoreScanResult({
  ownerId = null,
  source,
  files,
  preSkippedCount = 0,
  dependencyScan = null,
  scanHistory = false,
  commitsScanned = 0,
  historyTruncated = false,
  historyWarning = null,
  repoUrl = null,
  projectNameOverride = '',
}) {
  const { findings, riskScore, grade, stats } = await scanFilesAsync(files, { preSkippedCount });
  return storePrecomputedScanResult({
    ownerId,
    source,
    findings,
    riskScore,
    grade,
    stats,
    dependencyScan,
    scanHistory,
    commitsScanned,
    historyTruncated,
    historyWarning,
    repoUrl,
    projectNameOverride,
  });
}

function formatMarkdownReport(result) {
  const {
    scanId,
    source,
    createdAt,
    riskScore,
    grade,
    stats,
    findings,
    scanHistory,
    commitsScanned,
    historyTruncated,
    historyWarning,
  } = result;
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
    ...(scanHistory
      ? [
          `- **Git History Scanned:** Yes (${commitsScanned} commits${historyTruncated ? ', truncated' : ''})`,
        ]
      : []),
    ...(historyWarning ? [`- **History Notice:** ${historyWarning}`] : []),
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
  lines.push(`| Severity | Status | Rule | File | Line | Commit | Masked Secret | Test File |`);
  lines.push(`|---|---|---|---|---|---|---|---|`);
  for (const f of findings) {
    const safeFile = f.file.replace(/\|/g, '\\|');
    const safeMask = f.maskedSecret.replace(/\|/g, '\\|');
    const statusLabel = f.status === 'history-only' ? 'Deleted (in history)' : 'Current';
    const commitLabel = f.lastSeenCommit?.hash
      ? `\`${f.lastSeenCommit.hash}\` (${f.occurrences || 1}x)`
      : f.commit?.hash
        ? `\`${f.commit.hash}\``
        : '—';
    lines.push(
      `| ${f.severity} | ${statusLabel} | ${f.ruleName} | \`${safeFile}\` | ${f.line} | ${commitLabel} | \`${safeMask}\` | ${f.inTestFile ? 'Yes' : 'No'} |`
    );
  }

  lines.push(``, `## Remediation Details`, ``);
  findings.forEach((f, idx) => {
    const fpTag = f.likelyFalsePositive ? ' (Likely false positive)' : '';
    const histTag = f.status === 'history-only' ? ' [Deleted but still in history]' : '';
    lines.push(`### ${idx + 1}. [${f.severity}] ${f.ruleName}${fpTag}${histTag} (\`${f.file}:${f.line}\`)`);
    lines.push(``);
    lines.push(`- **Masked Preview:** \`${f.preview}\``);
    if (f.firstSeenCommit || f.lastSeenCommit) {
      lines.push(
        `- **Commit History:** First seen \`${f.firstSeenCommit?.hash || '?'}\` (${f.firstSeenCommit?.date || '?'}) · Last seen \`${f.lastSeenCommit?.hash || '?'}\` (${f.lastSeenCommit?.date || '?'}) · Occurrences: ${f.occurrences || 1}`
      );
    }
    if (f.remediation.historyWarning) {
      lines.push(`- **History Warning:** ${f.remediation.historyWarning}`);
    }
    if (f.remediation.browserNote) {
      lines.push(`- **Browser Security Note:** ${f.remediation.browserNote}`);
    }
    lines.push(`- **Provider Docs:** ${f.remediation.docsUrl}`);
    lines.push(`- **Recommended Steps:**`);
    for (const step of f.remediation.steps) {
      lines.push(`  1. ${step}`);
    }
    if (f.remediation.historyCommands?.filterRepo) {
      lines.push(`- **History Cleanup Commands:**`);
      lines.push('```bash');
      lines.push(f.remediation.historyCommands.filterRepo);
      lines.push('```');
    }
    lines.push(``);
  });

  if (result.dependencyScan?.enabled) {
    const depFindings = result.dependencyScan.findings || [];
    lines.push(`## Dependency Vulnerabilities (${depFindings.length})`, ``);
    if (result.dependencyScan.error) {
      lines.push(`> **Warning:** ${result.dependencyScan.error}`, ``);
    } else if (depFindings.length === 0) {
      lines.push(`No known vulnerable dependencies were reported by OSV.dev.`, ``);
    } else {
      lines.push(`| Severity | Package | Ecosystem | Installed | Fixed Version | Advisory |`);
      lines.push(`|---|---|---|---|---|---|`);
      for (const dep of depFindings) {
        lines.push(
          `| ${dep.severity} | \`${dep.packageName}\` | ${dep.ecosystem} | \`${dep.installedVersion}\` | \`${dep.fixedVersion || 'None'}\` | [${dep.advisoryId}](${dep.advisoryUrl}) |`
        );
      }
      lines.push(``);
    }
  }

  return lines.join('\n');
}

export function healthCheck(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  return res.json({ success: true, data: { status: 'ok' } });
}

export function listRules(_req, res) {
  return res.json({ success: true, data: getPublicRules() });
}

export async function scanUploadedZip(req, res, next) {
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

    const rawProjectName =
      typeof req.body?.projectName === 'string' && req.body.projectName.trim()
        ? req.body.projectName.trim()
        : '';
    const scanDependencies =
      String(req.body?.scanDependencies || '').toLowerCase() === 'true' ||
      req.body?.scanDependencies === true;

    const { files, dependencyFiles, preSkippedCount } = extractZipFromBuffer(req.file.buffer, {
      archiveName: path.basename(originalName),
      includeDependencyFiles: scanDependencies,
    });

    const dependencyScan = scanDependencies
      ? await scanDependenciesWithOsv([...files, ...(dependencyFiles || [])])
      : emptyDependencyScan(false);

    const result = await buildAndStoreScanResult({
      ownerId: req.user?.id || null,
      source: { type: 'zip', name: path.basename(originalName) },
      files,
      preSkippedCount,
      dependencyScan,
      projectNameOverride: rawProjectName,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export async function scanTextSnippet(req, res, next) {
  try {
    const parsed = textScanSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid text scan input.';
      return res.status(400).json({ success: false, message: firstIssue });
    }

    const filename = sanitizeFilename(parsed.data.filename);
    const files = [{ path: filename, content: parsed.data.content }];
    const dependencyScan = parsed.data.scanDependencies
      ? await scanDependenciesWithOsv(files)
      : emptyDependencyScan(false);

    const result = await buildAndStoreScanResult({
      ownerId: req.user?.id || null,
      source: { type: 'text', name: filename },
      files,
      dependencyScan,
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

    const { repoUrl, scanHistory, scanDependencies } = parsed.data;

    if (scanHistory) {
      const historyResult = await cloneAndScanGitHubHistory(repoUrl, {
        includeDependencyFiles: scanDependencies,
      });
      if (historyResult.gitAvailable === false) {
        const latest = await fetchGitHubRepoFiles(repoUrl, {
          includeDependencyFiles: scanDependencies,
        });
        const dependencyScan = scanDependencies
          ? await scanDependenciesWithOsv([...latest.files, ...(latest.dependencyFiles || [])])
          : emptyDependencyScan(false);
        const fallback = await buildAndStoreScanResult({
          ownerId: req.user?.id || null,
          source: { type: 'github', name: latest.sourceName },
          files: latest.files,
          preSkippedCount: latest.preSkippedCount,
          dependencyScan,
          scanHistory: false,
          commitsScanned: 0,
          historyTruncated: false,
          historyWarning:
            'Git is not installed on the server; fell back to scanning the latest repository files only.',
          repoUrl: latest.repoUrl,
        });
        return res.status(200).json({ success: true, data: fallback });
      }

      const dependencyScan = scanDependencies
        ? await scanDependenciesWithOsv(historyResult.manifestFiles || [])
        : emptyDependencyScan(false);

      const stored = await storePrecomputedScanResult({
        ownerId: req.user?.id || null,
        source: { type: 'github', name: historyResult.sourceName },
        findings: historyResult.findings,
        riskScore: historyResult.riskScore,
        grade: historyResult.grade,
        stats: historyResult.stats,
        dependencyScan,
        scanHistory: true,
        commitsScanned: historyResult.commitsScanned,
        historyTruncated: historyResult.historyTruncated,
        historyWarning: historyResult.historyWarning,
        repoUrl: historyResult.cleanRepoUrl,
      });
      return res.status(200).json({ success: true, data: stored });
    }

    const { sourceName, repoUrl: cleanRepoUrl, files, dependencyFiles, preSkippedCount } =
      await fetchGitHubRepoFiles(repoUrl, {
        includeDependencyFiles: scanDependencies,
      });
    const dependencyScan = scanDependencies
      ? await scanDependenciesWithOsv([...files, ...(dependencyFiles || [])])
      : emptyDependencyScan(false);

    const result = await buildAndStoreScanResult({
      ownerId: req.user?.id || null,
      source: { type: 'github', name: sourceName },
      files,
      preSkippedCount,
      dependencyScan,
      repoUrl: cleanRepoUrl,
    });

    return res.status(200).json({ success: true, data: result });
  } catch (err) {
    return next(err);
  }
}

export async function getScanResult(req, res) {
  const { scanId } = req.params;
  const result = authorizeScanAccess(req, scanId);
  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Scan not found.',
    });
  }

  let latestDismissals = result.dismissals || [];
  if (req.user?.id) {
    try {
      const projectName = result.projectName || normalizeProjectName({
        source: result.source,
        repoUrl: result.repoUrl,
      });
      latestDismissals = await listUserDismissals(req.user.id, projectName);
    } catch {
      // Keep existing dismissals if DB is unavailable
    }
  }

  return res.json({
    success: true,
    data: {
      ...result,
      dismissals: latestDismissals,
    },
  });
}

export function downloadJsonReport(req, res) {
  const { scanId } = req.params;
  const result = authorizeScanAccess(req, scanId);
  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Scan not found.',
    });
  }

  const safeId = scanId.replace(/[^a-zA-Z0-9-]/g, '');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="leaklens-report-${safeId}.json"`);
  return res.send(JSON.stringify({ success: true, data: result }, null, 2));
}

export function downloadMarkdownReport(req, res) {
  const { scanId } = req.params;
  const result = authorizeScanAccess(req, scanId);
  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Scan not found.',
    });
  }

  const safeId = scanId.replace(/[^a-zA-Z0-9-]/g, '');
  const markdown = formatMarkdownReport(result);
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="leaklens-report-${safeId}.md"`);
  return res.send(markdown);
}

export function downloadCsvReport(req, res) {
  const { scanId } = req.params;
  const result = authorizeScanAccess(req, scanId);
  if (!result) {
    return res.status(404).json({
      success: false,
      message: 'Scan not found.',
    });
  }

  const safeId = scanId.replace(/[^a-zA-Z0-9-]/g, '');
  const csv = formatCsvReport(result);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="leaklens-report-${safeId}.csv"`);
  return res.send(csv);
}
