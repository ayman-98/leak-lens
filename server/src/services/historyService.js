import path from 'node:path';
import { query } from '../db/index.js';
import { calculateRiskScore } from '../utils/riskScore.js';

const GITHUB_URL_NORM_RE =
  /^https?:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/i;
const GITHUB_SLUG_RE =
  /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]+?)(?:\.git)?$/;

export function normalizeProjectName({ source, repoUrl, projectName } = {}) {
  const override = String(projectName || '').trim();
  const sourceType = source?.type || '';

  if (sourceType === 'github' || repoUrl) {
    const raw = override || String(repoUrl || source?.name || '').trim();
    const urlMatch = raw.match(GITHUB_URL_NORM_RE);
    if (urlMatch) {
      return `https://github.com/${urlMatch[1].toLowerCase()}/${urlMatch[2].toLowerCase()}`;
    }
    const slugMatch = raw.match(GITHUB_SLUG_RE);
    if (slugMatch) {
      return `https://github.com/${slugMatch[1].toLowerCase()}/${slugMatch[2].toLowerCase()}`;
    }
    return raw.toLowerCase();
  }

  if (sourceType === 'zip') {
    const candidate = override || String(source?.name || 'archive.zip').trim();
    return path.basename(candidate) || 'archive.zip';
  }

  return override || String(source?.name || 'snippet.txt').trim() || 'snippet.txt';
}

function formatFingerprintMeta(row) {
  return {
    fingerprint: row.fingerprint,
    ruleId: row.rule_id || row.ruleId,
    ruleName: row.rule_name || row.ruleName || row.rule_id || row.ruleId || '',
    severity: row.severity,
    file: row.file_path || row.file,
    line: Number(row.line) || 1,
    maskedSecret: row.masked_secret || row.maskedSecret || '',
    status: row.finding_status || row.status || 'current',
  };
}

/**
 * Compares current findings against a user's previous scan of the same project
 * using non-reversible HMAC-SHA256 fingerprints.
 */
export function compareScanFindings({
  previousScan,
  previousFingerprints = [],
  currentFindings = [],
  currentRiskScore = 0,
}) {
  if (!previousScan) {
    return { hasPreviousScan: false };
  }

  const prevMap = new Map();
  for (const row of previousFingerprints) {
    if (!row?.fingerprint || prevMap.has(row.fingerprint)) continue;
    prevMap.set(row.fingerprint, formatFingerprintMeta(row));
  }

  const currMap = new Map();
  for (const finding of currentFindings) {
    if (!finding?.fingerprint || currMap.has(finding.fingerprint)) continue;
    currMap.set(finding.fingerprint, {
      fingerprint: finding.fingerprint,
      ruleId: finding.ruleId,
      ruleName: finding.ruleName || finding.ruleId || '',
      severity: finding.severity,
      file: finding.file,
      line: Number(finding.line) || 1,
      maskedSecret: finding.maskedSecret || '',
      status: finding.status || 'current',
    });
  }

  const newFindings = [];
  const unchangedFindings = [];
  const resolvedFindings = [];

  for (const [fp, meta] of currMap.entries()) {
    if (prevMap.has(fp)) {
      unchangedFindings.push(meta);
    } else {
      newFindings.push(meta);
    }
  }

  for (const [fp, meta] of prevMap.entries()) {
    if (!currMap.has(fp)) {
      resolvedFindings.push(meta);
    }
  }

  const previousRiskScore = Number(previousScan.risk_score ?? previousScan.riskScore ?? 0);
  const riskScoreDelta = Number(currentRiskScore) - previousRiskScore;

  return {
    hasPreviousScan: true,
    previousScanId: previousScan.id,
    previousCreatedAt: previousScan.created_at || previousScan.createdAt || null,
    previousRiskScore,
    currentRiskScore: Number(currentRiskScore),
    riskScoreDelta,
    counts: {
      new: newFindings.length,
      resolved: resolvedFindings.length,
      unchanged: unchangedFindings.length,
    },
    newFingerprints: newFindings.map((f) => f.fingerprint),
    resolvedFingerprints: resolvedFindings.map((f) => f.fingerprint),
    unchangedFingerprints: unchangedFindings.map((f) => f.fingerprint),
    newFindings,
    resolvedFindings,
    unchangedFindings,
  };
}

async function insertFingerprintRows(scanId, findings) {
  if (!Array.isArray(findings) || findings.length === 0) return;

  const chunkSize = 200;
  for (let i = 0; i < findings.length; i += chunkSize) {
    const slice = findings.slice(i, i + chunkSize);
    const values = [];
    const placeholders = slice.map((f, idx) => {
      const base = idx * 9;
      values.push(
        scanId,
        f.fingerprint,
        f.ruleId || 'unknown',
        f.ruleName || f.ruleId || '',
        f.severity || 'LOW',
        f.file || 'unknown',
        Number(f.line) || 1,
        f.maskedSecret || '',
        f.status || 'current'
      );
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9})`;
    });

    await query(
      `
      INSERT INTO scan_fingerprints (
        scan_id,
        fingerprint,
        rule_id,
        rule_name,
        severity,
        file_path,
        line,
        masked_secret,
        finding_status
      ) VALUES ${placeholders.join(', ')}
      `,
      values
    );
  }
}

export async function listUserDismissals(userId, projectName = '') {
  if (!userId) return [];

  if (projectName) {
    const res = await query(
      `
      SELECT id, project_name, fingerprint, status, reason, created_at
      FROM finding_dismissals
      WHERE user_id = $1 AND project_name = $2
      ORDER BY created_at DESC
      `,
      [userId, projectName]
    );
    return (res.rows || []).map((row) => ({
      id: row.id,
      projectName: row.project_name,
      fingerprint: row.fingerprint,
      status: row.status,
      reason: row.reason || '',
      createdAt: row.created_at,
    }));
  }

  const res = await query(
    `
    SELECT id, project_name, fingerprint, status, reason, created_at
    FROM finding_dismissals
    WHERE user_id = $1
    ORDER BY created_at DESC
    `,
    [userId]
  );
  return (res.rows || []).map((row) => ({
    id: row.id,
    projectName: row.project_name,
    fingerprint: row.fingerprint,
    status: row.status,
    reason: row.reason || '',
    createdAt: row.created_at,
  }));
}

/**
 * Records an authenticated scan's metadata & HMAC fingerprints in Postgres,
 * compares against the user's most recent prior scan of the same project,
 * and loads any active project dismissals.
 * Never stores source code or raw secrets.
 */
export async function recordUserScanAndCompare({ userId, result, projectNameOverride = '' }) {
  const projectName = normalizeProjectName({
    source: result.source,
    repoUrl: result.repoUrl,
    projectName: projectNameOverride,
  });

  const enriched = {
    ...result,
    projectName,
    comparison: { hasPreviousScan: false },
    dismissals: [],
  };

  if (!userId) {
    return enriched;
  }

  try {
    const prevScanRes = await query(
      `
      SELECT id, risk_score, created_at
      FROM scan_history
      WHERE user_id = $1 AND project_name = $2 AND id <> $3
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [userId, projectName, result.scanId]
    );

    const prevScan = prevScanRes.rows?.[0] || null;
    let prevFingerprints = [];
    if (prevScan) {
      const fpRes = await query(
        `
        SELECT fingerprint, rule_id, rule_name, severity, file_path, line, masked_secret, finding_status
        FROM scan_fingerprints
        WHERE scan_id = $1
        `,
        [prevScan.id]
      );
      prevFingerprints = fpRes.rows || [];
    }

    const dismissals = await listUserDismissals(userId, projectName);
    const comparison = compareScanFindings({
      previousScan: prevScan,
      previousFingerprints: prevFingerprints,
      currentFindings: result.findings || [],
      currentRiskScore: result.riskScore || 0,
    });

    const counts = result.stats?.countsBySeverity || {};
    const status = result.historyTruncated ? 'truncated' : 'completed';

    await query(
      `
      INSERT INTO scan_history (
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
        commits_scanned
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      `,
      [
        result.scanId,
        userId,
        result.source?.type || 'text',
        projectName,
        result.createdAt || new Date().toISOString(),
        status,
        counts.CRITICAL || 0,
        counts.HIGH || 0,
        counts.MEDIUM || 0,
        counts.LOW || 0,
        (result.findings || []).length,
        result.riskScore || 0,
        result.stats?.filesScanned || 0,
        Boolean(result.scanHistory),
        result.commitsScanned || 0,
      ]
    );

    await insertFingerprintRows(result.scanId, result.findings || []);

    return {
      ...enriched,
      comparison,
      dismissals,
    };
  } catch (err) {
    // Allow ephemeral scanning to continue if Postgres isn't configured in local dev or tests
    if (!process.env.VITEST && err?.statusCode !== 503) {
      console.error('[LeakLens History] Failed to record scan history:', err?.message || 'DB error');
    }
    return enriched;
  }
}

export async function listUserScanHistory(userId, limit = 50) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
  const res = await query(
    `
    SELECT
      id,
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
      commits_scanned
    FROM scan_history
    WHERE user_id = $1
    ORDER BY created_at DESC
    LIMIT $2
    `,
    [userId, safeLimit]
  );

  return (res.rows || []).map((row) => ({
    id: row.id,
    sourceType: row.source_type,
    projectName: row.project_name,
    createdAt: row.created_at,
    status: row.status,
    countsBySeverity: {
      CRITICAL: row.critical_count || 0,
      HIGH: row.high_count || 0,
      MEDIUM: row.medium_count || 0,
      LOW: row.low_count || 0,
    },
    totalFindings: row.total_findings || 0,
    riskScore: row.risk_score || 0,
    filesScanned: row.files_scanned || 0,
    scanHistory: Boolean(row.scan_history_enabled),
    commitsScanned: row.commits_scanned || 0,
  }));
}

export async function getUserScanHistoryDetail(userId, scanId) {
  const scanRes = await query(
    `
    SELECT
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
      commits_scanned
    FROM scan_history
    WHERE id = $1 AND user_id = $2
    LIMIT 1
    `,
    [scanId, userId]
  );

  const row = scanRes.rows?.[0];
  if (!row) return null;

  const [fpRes, dismissals] = await Promise.all([
    query(
      `
      SELECT id, fingerprint, rule_id, rule_name, severity, file_path, line, masked_secret, finding_status
      FROM scan_fingerprints
      WHERE scan_id = $1
      ORDER BY
        CASE severity
          WHEN 'CRITICAL' THEN 0
          WHEN 'HIGH' THEN 1
          WHEN 'MEDIUM' THEN 2
          ELSE 3
        END,
        file_path ASC,
        line ASC
      `,
      [scanId]
    ),
    listUserDismissals(userId, row.project_name),
  ]);

  const dismissalByFp = new Map(dismissals.map((d) => [d.fingerprint, d]));
  const findings = (fpRes.rows || []).map((f) => ({
    id: f.id,
    fingerprint: f.fingerprint,
    ruleId: f.rule_id,
    ruleName: f.rule_name || f.rule_id,
    severity: f.severity,
    file: f.file_path,
    line: f.line,
    maskedSecret: f.masked_secret,
    status: f.finding_status || 'current',
    dismissal: dismissalByFp.get(f.fingerprint) || null,
  }));

  const activeCounts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  for (const f of findings) {
    if (!f.dismissal) {
      activeCounts[f.severity] = (activeCounts[f.severity] || 0) + 1;
    }
  }
  const activeRisk = calculateRiskScore(activeCounts);

  return {
    scan: {
      id: row.id,
      sourceType: row.source_type,
      projectName: row.project_name,
      createdAt: row.created_at,
      status: row.status,
      countsBySeverity: {
        CRITICAL: row.critical_count || 0,
        HIGH: row.high_count || 0,
        MEDIUM: row.medium_count || 0,
        LOW: row.low_count || 0,
      },
      totalFindings: row.total_findings || 0,
      riskScore: row.risk_score || 0,
      activeRiskScore: activeRisk.riskScore,
      activeGrade: activeRisk.grade,
      filesScanned: row.files_scanned || 0,
      scanHistory: Boolean(row.scan_history_enabled),
      commitsScanned: row.commits_scanned || 0,
    },
    findings,
    dismissals,
  };
}

export async function upsertUserDismissal({ userId, projectName, fingerprint, status, reason = '' }) {
  const res = await query(
    `
    INSERT INTO finding_dismissals (user_id, project_name, fingerprint, status, reason)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (user_id, project_name, fingerprint)
    DO UPDATE SET
      status = EXCLUDED.status,
      reason = EXCLUDED.reason,
      created_at = NOW()
    RETURNING id, project_name, fingerprint, status, reason, created_at
    `,
    [userId, projectName, fingerprint, status, reason]
  );

  const row = res.rows[0];
  return {
    id: row.id,
    projectName: row.project_name,
    fingerprint: row.fingerprint,
    status: row.status,
    reason: row.reason || '',
    createdAt: row.created_at,
  };
}

export async function deleteUserDismissal({ userId, dismissalId }) {
  const res = await query(
    `
    DELETE FROM finding_dismissals
    WHERE id = $1 AND user_id = $2
    RETURNING id, project_name, fingerprint
    `,
    [dismissalId, userId]
  );
  const row = res.rows?.[0];
  if (!row) return null;
  return {
    id: row.id,
    projectName: row.project_name,
    fingerprint: row.fingerprint,
  };
}
