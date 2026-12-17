import crypto from 'node:crypto';
import { config } from '../config.js';
import { getInnerFilePath, IGNORED_DIRS } from './ignore.js';

const OSV_QUERYBATCH_URL = 'https://api.osv.dev/v1/querybatch';
const OSV_VULN_BASE_URL = 'https://api.osv.dev/v1/vulns';

function isInIgnoredDirectory(filePath) {
  const inner = getInnerFilePath(filePath);
  const parts = inner.split('/');
  return parts.slice(0, -1).some((part) => IGNORED_DIRS.has(part.toLowerCase()));
}

function cleanNpmVersion(rawSpec) {
  if (typeof rawSpec !== 'string') return null;
  const trimmed = rawSpec.trim();
  if (
    !trimmed ||
    trimmed === '*' ||
    trimmed.toLowerCase() === 'latest' ||
    trimmed.startsWith('workspace:') ||
    trimmed.startsWith('file:') ||
    trimmed.startsWith('link:') ||
    trimmed.startsWith('git') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://')
  ) {
    return null;
  }

  // Handle npm:alias@version
  let candidate = trimmed;
  if (candidate.startsWith('npm:')) {
    const atIdx = candidate.lastIndexOf('@');
    if (atIdx <= 4) return null;
    candidate = candidate.slice(atIdx + 1);
  }

  // Extract first clean semver (e.g. ^4.17.20, ~1.2.3, >=2.0.1, v1.2.3)
  const match = candidate.match(/^[v^~=<> ]*(\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?)/);
  return match ? match[1] : null;
}

export function parsePackageJson(content, manifestFile = 'package.json') {
  if (typeof content !== 'string' || !content.trim()) return [];
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return [];
  }

  const packages = [];
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies']) {
    const map = parsed?.[field];
    if (!map || typeof map !== 'object') continue;
    for (const [name, spec] of Object.entries(map)) {
      const version = cleanNpmVersion(spec);
      if (name && version) {
        packages.push({
          name: String(name).trim(),
          ecosystem: 'npm',
          version,
          manifestFile,
        });
      }
    }
  }
  return packages;
}

function extractNameFromNodeModulesKey(pkgPath) {
  const normalized = String(pkgPath || '').replace(/\\/g, '/');
  const idx = normalized.lastIndexOf('node_modules/');
  if (idx === -1) return normalized || null;
  return normalized.slice(idx + 'node_modules/'.length) || null;
}

export function parsePackageLockJson(content, manifestFile = 'package-lock.json') {
  if (typeof content !== 'string' || !content.trim()) return [];
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return [];
  }

  const packages = [];

  // lockfileVersion 2/3 "packages" map
  if (parsed?.packages && typeof parsed.packages === 'object') {
    for (const [pkgPath, entry] of Object.entries(parsed.packages)) {
      if (!pkgPath || !entry || typeof entry !== 'object') continue;
      const version = cleanNpmVersion(entry.version);
      const name = (entry.name && String(entry.name).trim()) || extractNameFromNodeModulesKey(pkgPath);
      if (name && version) {
        packages.push({
          name,
          ecosystem: 'npm',
          version,
          manifestFile,
        });
      }
    }
  }

  // lockfileVersion 1 "dependencies" tree
  const walkDepsV1 = (depsMap) => {
    if (!depsMap || typeof depsMap !== 'object') return;
    for (const [name, entry] of Object.entries(depsMap)) {
      if (!entry || typeof entry !== 'object') continue;
      const version = cleanNpmVersion(entry.version);
      if (name && version) {
        packages.push({
          name: String(name).trim(),
          ecosystem: 'npm',
          version,
          manifestFile,
        });
      }
      if (entry.dependencies) {
        walkDepsV1(entry.dependencies);
      }
    }
  };
  if (packages.length === 0 && parsed?.dependencies) {
    walkDepsV1(parsed.dependencies);
  }

  return packages;
}

export function parseRequirementsTxt(content, manifestFile = 'requirements.txt') {
  if (typeof content !== 'string' || !content.trim()) return [];
  const packages = [];
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const withoutComment = rawLine.replace(/\s+#.*$/, '').replace(/^#.*$/, '').trim();
    if (!withoutComment || withoutComment.startsWith('-')) continue;

    // Strip environment markers (; python_version < ...)
    const spec = withoutComment.split(';')[0].trim();
    const match = spec.match(
      /^([A-Za-z0-9._-]+)(?:\[[^\]]+\])?\s*(?:===|==|~=|>=|<=)\s*([A-Za-z0-9.*+_!-]+)/
    );
    if (match) {
      const name = match[1].trim();
      const version = match[2].replace(/,\s*$/, '').trim();
      if (name && version && !version.includes('*')) {
        packages.push({
          name,
          ecosystem: 'PyPI',
          version,
          manifestFile,
        });
      }
    }
  }
  return packages;
}

export function parsePomXml(content, manifestFile = 'pom.xml') {
  if (typeof content !== 'string' || !content.trim()) return [];
  const stripped = content.replace(/<!--[\s\S]*?-->/g, '');

  const properties = {};
  const propsMatch = stripped.match(/<properties>([\s\S]*?)<\/properties>/i);
  if (propsMatch) {
    const propRe = /<([A-Za-z0-9._-]+)>([^<]+)<\/\1>/g;
    let pm;
    while ((pm = propRe.exec(propsMatch[1])) !== null) {
      properties[pm[1].trim()] = pm[2].trim();
    }
  }

  const resolveProp = (val) => {
    if (!val) return '';
    return val.replace(/\$\{([^}]+)\}/g, (full, key) => properties[key.trim()] || full);
  };

  const packages = [];
  const depRe = /<dependency>([\s\S]*?)<\/dependency>/gi;
  let dm;
  while ((dm = depRe.exec(stripped)) !== null) {
    const block = dm[1];
    const groupMatch = block.match(/<groupId>\s*([^<\s]+)\s*<\/groupId>/i);
    const artifactMatch = block.match(/<artifactId>\s*([^<\s]+)\s*<\/artifactId>/i);
    const versionMatch = block.match(/<version>\s*([^<\s]+)\s*<\/version>/i);
    if (!groupMatch || !artifactMatch || !versionMatch) continue;

    const groupId = resolveProp(groupMatch[1].trim());
    const artifactId = resolveProp(artifactMatch[1].trim());
    const version = resolveProp(versionMatch[1].trim()).replace(/^[\[\(]|[\]\)]$/g, '');

    if (
      !groupId ||
      !artifactId ||
      !version ||
      version.includes('${') ||
      groupId.includes('${') ||
      version.includes(',')
    ) {
      continue;
    }

    packages.push({
      name: `${groupId}:${artifactId}`,
      ecosystem: 'Maven',
      version,
      manifestFile,
    });
  }

  return packages;
}

export function extractDependenciesFromFiles(files = []) {
  const manifestsFound = [];
  const deduped = new Map();

  for (const file of files) {
    if (!file?.path || typeof file.content !== 'string') continue;
    if (isInIgnoredDirectory(file.path)) continue;

    const inner = getInnerFilePath(file.path);
    const baseName = (inner.split('/').pop() || '').toLowerCase();

    let parsed = [];
    if (baseName === 'package.json') {
      parsed = parsePackageJson(file.content, file.path);
    } else if (baseName === 'package-lock.json') {
      parsed = parsePackageLockJson(file.content, file.path);
    } else if (baseName === 'requirements.txt') {
      parsed = parseRequirementsTxt(file.content, file.path);
    } else if (baseName === 'pom.xml') {
      parsed = parsePomXml(file.content, file.path);
    } else {
      continue;
    }

    manifestsFound.push(file.path);
    for (const pkg of parsed) {
      const key = `${pkg.ecosystem}\0${pkg.name.toLowerCase()}\0${pkg.version}`;
      if (!deduped.has(key)) {
        deduped.set(key, pkg);
      }
    }
  }

  return {
    manifestsFound: Array.from(new Set(manifestsFound)),
    packages: Array.from(deduped.values()),
  };
}

function normalizeSeverityString(raw) {
  const upper = String(raw || '').trim().toUpperCase();
  if (upper === 'CRITICAL') return 'CRITICAL';
  if (upper === 'HIGH') return 'HIGH';
  if (upper === 'MODERATE' || upper === 'MEDIUM') return 'MEDIUM';
  if (upper === 'LOW') return 'LOW';
  return null;
}

function estimateCvssV3VectorSeverity(scoreStr) {
  const s = String(scoreStr || '').trim();
  const num = Number(s);
  if (Number.isFinite(num) && num > 0) {
    if (num >= 9.0) return 'CRITICAL';
    if (num >= 7.0) return 'HIGH';
    if (num >= 4.0) return 'MEDIUM';
    return 'LOW';
  }
  if (!s.startsWith('CVSS:3')) return null;

  const metrics = {};
  for (const part of s.split('/').slice(1)) {
    const [k, v] = part.split(':');
    if (k && v) metrics[k] = v;
  }

  const av = { N: 0.85, A: 0.62, L: 0.55, P: 0.2 }[metrics.AV] ?? 0.85;
  const ac = { L: 0.77, H: 0.44 }[metrics.AC] ?? 0.77;
  const prMap =
    metrics.S === 'C'
      ? { N: 0.85, L: 0.68, H: 0.5 }
      : { N: 0.85, L: 0.62, H: 0.27 };
  const pr = prMap[metrics.PR] ?? 0.85;
  const ui = { N: 0.85, R: 0.62 }[metrics.UI] ?? 0.85;
  const cia = { H: 0.56, L: 0.22, N: 0 };
  const c = cia[metrics.C] ?? 0;
  const i = cia[metrics.I] ?? 0;
  const a = cia[metrics.A] ?? 0;

  const iss = 1 - (1 - c) * (1 - i) * (1 - a);
  if (iss <= 0) return 'LOW';
  const impact =
    metrics.S === 'C'
      ? 7.52 * (iss - 0.029) - 3.25 * Math.pow(iss - 0.02, 15)
      : 6.42 * iss;
  const exploitability = 8.22 * av * ac * pr * ui;
  const base =
    impact <= 0
      ? 0
      : metrics.S === 'C'
        ? Math.min(1.08 * (impact + exploitability), 10)
        : Math.min(impact + exploitability, 10);
  const rounded = Math.ceil(base * 10) / 10;

  if (rounded >= 9.0) return 'CRITICAL';
  if (rounded >= 7.0) return 'HIGH';
  if (rounded >= 4.0) return 'MEDIUM';
  return 'LOW';
}

export function extractOsvSeverity(vuln) {
  const dbSev = normalizeSeverityString(vuln?.database_specific?.severity);
  if (dbSev) return dbSev;

  const ecoSev = Array.isArray(vuln?.affected)
    ? vuln.affected
        .map((a) => normalizeSeverityString(a?.ecosystem_specific?.severity || a?.database_specific?.severity))
        .find(Boolean)
    : null;
  if (ecoSev) return ecoSev;

  if (Array.isArray(vuln?.severity)) {
    for (const entry of vuln.severity) {
      const fromText = normalizeSeverityString(entry?.score);
      if (fromText) return fromText;
      const fromCvss = estimateCvssV3VectorSeverity(entry?.score);
      if (fromCvss) return fromCvss;
    }
  }

  return 'MEDIUM';
}

export function extractFixedVersion(vuln, packageName, ecosystem) {
  const affectedList = Array.isArray(vuln?.affected) ? vuln.affected : [];
  const matching = affectedList.filter((a) => {
    if (!a?.package) return true;
    const sameName = String(a.package.name || '').toLowerCase() === String(packageName || '').toLowerCase();
    const sameEco = String(a.package.ecosystem || '').toLowerCase() === String(ecosystem || '').toLowerCase();
    return sameName && sameEco;
  });
  const candidates = matching.length > 0 ? matching : affectedList;

  const fixedSet = new Set();
  for (const aff of candidates) {
    for (const range of aff?.ranges || []) {
      for (const evt of range?.events || []) {
        if (evt?.fixed) {
          fixedSet.add(String(evt.fixed).trim());
        }
      }
    }
  }

  return Array.from(fixedSet)[0] || null;
}

async function fetchJsonWithTimeout(fetchImpl, url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { ...options, signal: controller.signal });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function hydrateMinimalVulns(vulnIds, fetchImpl, timeoutMs) {
  const detailMap = new Map();
  const ids = Array.from(vulnIds);
  const concurrency = 6;

  for (let i = 0; i < ids.length; i += concurrency) {
    const slice = ids.slice(i, i + concurrency);
    await Promise.all(
      slice.map(async (id) => {
        try {
          const res = await fetchJsonWithTimeout(
            fetchImpl,
            `${OSV_VULN_BASE_URL}/${encodeURIComponent(id)}`,
            {
              method: 'GET',
              headers: { Accept: 'application/json' },
            },
            timeoutMs
          );
          if (res?.ok) {
            const data = await res.json();
            if (data?.id) {
              detailMap.set(id, data);
            }
          }
        } catch {
          // Keep batch stub if individual advisory lookup fails
        }
      })
    );
  }

  return detailMap;
}

const SEVERITY_RANK = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

/**
 * Parses dependency manifests in memory and queries OSV.dev using ONLY
 * package name, ecosystem, and version. Never throws on OSV outages/rate-limits;
 * returns an error state instead so secret scan results are preserved.
 */
export async function scanDependenciesWithOsv(files, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const maxPackages = options.maxPackages ?? config.osvMaxPackages;
  const batchSize = options.batchSize ?? config.osvBatchSize;
  const timeoutMs = options.timeoutMs ?? config.osvTimeoutMs;

  const { manifestsFound, packages } = extractDependenciesFromFiles(files);

  if (manifestsFound.length === 0 || packages.length === 0) {
    return {
      enabled: true,
      status: 'no-manifests',
      error: null,
      manifestsFound,
      packagesChecked: 0,
      packagesSkipped: 0,
      truncated: false,
      countsBySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
      findings: [],
    };
  }

  const packagesToQuery = packages.slice(0, maxPackages);
  const packagesSkipped = Math.max(0, packages.length - packagesToQuery.length);
  const truncated = packagesSkipped > 0;

  try {
    const rawMatches = [];
    const minimalIdsToHydrate = new Set();

    for (let i = 0; i < packagesToQuery.length; i += batchSize) {
      const chunk = packagesToQuery.slice(i, i + batchSize);
      // Send ONLY package name, ecosystem, and version — never code or secrets
      const payload = {
        queries: chunk.map((pkg) => ({
          package: {
            name: pkg.name,
            ecosystem: pkg.ecosystem,
          },
          version: pkg.version,
        })),
      };

      const response = await fetchJsonWithTimeout(
        fetchImpl,
        OSV_QUERYBATCH_URL,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload),
        },
        timeoutMs
      );

      if (response.status === 429) {
        return {
          enabled: true,
          status: 'error',
          error: 'OSV.dev rate limit reached while checking dependencies. Secret scan results were preserved.',
          manifestsFound,
          packagesChecked: 0,
          packagesSkipped,
          truncated,
          countsBySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
          findings: [],
        };
      }

      if (!response.ok) {
        return {
          enabled: true,
          status: 'error',
          error: `OSV.dev vulnerability lookup failed (HTTP ${response.status}). Secret scan results were preserved.`,
          manifestsFound,
          packagesChecked: 0,
          packagesSkipped,
          truncated,
          countsBySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
          findings: [],
        };
      }

      const data = await response.json();
      const results = Array.isArray(data?.results) ? data.results : [];

      for (let idx = 0; idx < chunk.length; idx += 1) {
        const pkg = chunk[idx];
        const vulns = Array.isArray(results[idx]?.vulns) ? results[idx].vulns : [];
        for (const vuln of vulns) {
          if (!vuln?.id) continue;
          const isMinimalStub =
            vuln.summary === undefined &&
            vuln.severity === undefined &&
            !Array.isArray(vuln.affected);
          if (isMinimalStub) {
            minimalIdsToHydrate.add(vuln.id);
          }
          rawMatches.push({ pkg, vuln });
        }
      }
    }

    const hydratedMap =
      minimalIdsToHydrate.size > 0
        ? await hydrateMinimalVulns(minimalIdsToHydrate, fetchImpl, Math.min(timeoutMs, 8000))
        : new Map();

    const dedupFindingKeys = new Set();
    const findings = [];

    for (const { pkg, vuln } of rawMatches) {
      const fullVuln = hydratedMap.get(vuln.id) || vuln;
      const dedupKey = `${pkg.ecosystem}\0${pkg.name.toLowerCase()}\0${pkg.version}\0${fullVuln.id}`;
      if (dedupFindingKeys.has(dedupKey)) continue;
      dedupFindingKeys.add(dedupKey);

      const severity = extractOsvSeverity(fullVuln);
      const fixedVersion = extractFixedVersion(fullVuln, pkg.name, pkg.ecosystem);

      findings.push({
        id: crypto.randomUUID(),
        packageName: pkg.name,
        ecosystem: pkg.ecosystem,
        installedVersion: pkg.version,
        advisoryId: fullVuln.id,
        advisoryUrl: `https://osv.dev/vulnerability/${encodeURIComponent(fullVuln.id)}`,
        severity,
        fixedVersion,
        summary: String(fullVuln.summary || fullVuln.details || '').slice(0, 220),
        manifestFile: pkg.manifestFile,
      });
    }

    findings.sort((a, b) => {
      const sevDiff = (SEVERITY_RANK[a.severity] ?? 9) - (SEVERITY_RANK[b.severity] ?? 9);
      if (sevDiff !== 0) return sevDiff;
      return a.packageName.localeCompare(b.packageName) || a.advisoryId.localeCompare(b.advisoryId);
    });

    const countsBySeverity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
    for (const f of findings) {
      countsBySeverity[f.severity] = (countsBySeverity[f.severity] || 0) + 1;
    }

    return {
      enabled: true,
      status: 'completed',
      error: null,
      manifestsFound,
      packagesChecked: packagesToQuery.length,
      packagesSkipped,
      truncated,
      countsBySeverity,
      findings,
    };
  } catch (err) {
    const isTimeout = err?.name === 'AbortError';
    return {
      enabled: true,
      status: 'error',
      error: isTimeout
        ? `OSV.dev request timed out after ${Math.round(timeoutMs / 1000)}s. Secret scan results were preserved.`
        : 'Unable to reach OSV.dev to check dependency vulnerabilities. Secret scan results were preserved.',
      manifestsFound,
      packagesChecked: 0,
      packagesSkipped,
      truncated,
      countsBySeverity: { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 },
      findings: [],
    };
  }
}
