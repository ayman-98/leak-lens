const FORMULA_PREFIX_RE = /^[=+\-@]/;

/**
 * Sanitizes a single CSV cell:
 * - Prefixes cells starting with =, +, -, or @ with a single quote (') to prevent CSV formula injection.
 * - Doubles embedded quotes and wraps cells containing commas, quotes, or newlines in quotes.
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  if (FORMULA_PREFIX_RE.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function csvRow(cells) {
  return cells.map((cell) => escapeCsvCell(cell)).join(',');
}

/**
 * Serializes a sanitized LeakLens scan result (masked secrets + dependency findings) to CSV.
 * Raw secrets are never present on scanResult and are never written to CSV.
 */
export function formatCsvReport(result) {
  const {
    scanId = '',
    projectName = '',
    source = { type: '', name: '' },
    createdAt = '',
    riskScore = 0,
    grade = 'Clean',
    stats = {},
    findings = [],
    dependencyScan = null,
  } = result || {};

  const depFindings = dependencyScan?.findings || [];
  const counts = stats.countsBySeverity || {};
  const lines = [];

  // 1. Metadata & Scan Summary Header
  lines.push(
    csvRow([
      'Section',
      'Project',
      'Source Type',
      'Scan ID',
      'Scanned At',
      'Risk Score',
      'Grade',
      'Files Scanned',
      'Secret Findings',
      'Dependency Vulnerabilities',
      'CRITICAL Secrets',
      'HIGH Secrets',
      'MEDIUM Secrets',
      'LOW Secrets',
    ])
  );
  lines.push(
    csvRow([
      'Summary',
      projectName || source.name || '',
      String(source.type || '').toUpperCase(),
      scanId,
      createdAt,
      `${riskScore}/100`,
      grade,
      stats.filesScanned || 0,
      findings.length,
      depFindings.length,
      counts.CRITICAL || 0,
      counts.HIGH || 0,
      counts.MEDIUM || 0,
      counts.LOW || 0,
    ])
  );

  lines.push('');

  // 2. Unified Findings Table (Secrets & Dependency Vulnerabilities)
  lines.push(
    csvRow([
      'Finding Type',
      'Severity',
      'Rule / Ecosystem',
      'File / Package',
      'Line / Installed Version',
      'Status / Fixed Version',
      'Masked Secret / Advisory ID',
      'Recommended Fix',
    ])
  );

  for (const f of findings) {
    const firstStep =
      Array.isArray(f.remediation?.steps) && f.remediation.steps.length > 0
        ? f.remediation.steps[0]
        : f.remediation?.title || 'Rotate credential and move to environment variables.';

    lines.push(
      csvRow([
        'Secret',
        f.severity,
        f.ruleName || f.ruleId,
        f.file,
        f.line,
        f.status === 'history-only' ? 'Deleted (still in git history)' : 'Current',
        f.maskedSecret,
        firstStep,
      ])
    );
  }

  for (const dep of depFindings) {
    const fixNote = dep.fixedVersion
      ? `Upgrade ${dep.packageName} to >= ${dep.fixedVersion} (${dep.advisoryUrl})`
      : `Review advisory ${dep.advisoryUrl} (manifest: ${dep.manifestFile})`;

    lines.push(
      csvRow([
        'Dependency',
        dep.severity,
        dep.ecosystem,
        `${dep.packageName} (${dep.manifestFile})`,
        dep.installedVersion,
        dep.fixedVersion || 'No fix published',
        `${dep.advisoryId} (${dep.advisoryUrl})`,
        fixNote,
      ])
    );
  }

  return lines.join('\r\n');
}
