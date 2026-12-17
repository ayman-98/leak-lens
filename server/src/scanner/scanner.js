import crypto from 'node:crypto';
import path from 'node:path';
import { config } from '../config.js';
import { calculateRiskScore } from '../utils/riskScore.js';
import { evaluateEntropy, isNonSecretVarContext, isSensitiveContext } from './entropy.js';
import {
  downgradeSeverity,
  getInnerFilePath,
  hasInlineIgnore,
  isBinaryBuffer,
  isPlaceholderSecret,
  isTestFile,
  normalizePath,
  shouldSkipFile,
} from './ignore.js';
import { buildMaskedPreview, maskSecret } from './mask.js';
import { getRemediation } from './remediation.js';
import { DETECTION_RULES, HIGH_ENTROPY_RULE_META } from './rules.js';

const SEVERITY_ORDER = {
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
};

const ENV_FILE_RE = /^\.env(\.(?!example$|sample$|template$)[a-z0-9._-]+)?$/i;
const QUOTED_CANDIDATE_RE = /['"`]([^'"`\r\n]{20,})['"`]/g;
const ASSIGNED_CANDIDATE_RE = /(?:=|:)\s*([A-Za-z0-9+/=_-]{20,})(?=\s|$|;|,)/g;

function getFingerprintSecret() {
  return (
    process.env.FINGERPRINT_SECRET?.trim() ||
    config.fingerprintSecret ||
    config.jwtSecret ||
    'leaklens-dev-fingerprint-secret'
  );
}

/**
 * Computes an HMAC-SHA256 fingerprint of (ruleId + rawSecret) using FINGERPRINT_SECRET.
 * Never reveals or contains the raw secret value.
 */
export function computeFindingFingerprint(ruleId, rawSecret) {
  return crypto
    .createHmac('sha256', getFingerprintSecret())
    .update(`${ruleId}\0${rawSecret}`)
    .digest('hex');
}

function createFileDedupKey(ruleId, filePath, rawSecret) {
  return crypto
    .createHash('sha256')
    .update(`${ruleId}\0${filePath}\0${rawSecret}`)
    .digest('hex');
}

function spansOverlap(aStart, aEnd, spans) {
  for (const [bStart, bEnd] of spans) {
    if (aStart < bEnd && aEnd > bStart) {
      return true;
    }
  }
  return false;
}

function computeLineOffsets(content) {
  const lines = content.split(/\r?\n/);
  const offsets = [];
  let cursor = 0;
  for (let i = 0; i < lines.length; i += 1) {
    offsets.push(cursor);
    cursor += lines[i].length;
    if (content[cursor] === '\r') cursor += 1;
    if (content[cursor] === '\n') cursor += 1;
  }
  return { lines, offsets };
}

function findLineIndexAtOffset(offsets, offset) {
  let low = 0;
  let high = offsets.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (offsets[mid] <= offset) {
      if (mid === offsets.length - 1 || offsets[mid + 1] > offset) {
        return mid;
      }
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return 0;
}

export function createEphemeralSecretKey(ruleId, rawSecret, scanSalt) {
  return crypto
    .createHash('sha256')
    .update(`${scanSalt}\0${ruleId}\0${rawSecret}`)
    .digest('hex');
}

export function summarizeFindings(findings, baseStats = {}) {
  const sorted = [...findings].sort((a, b) => {
    const sevDiff = (SEVERITY_ORDER[a.severity] ?? 9) - (SEVERITY_ORDER[b.severity] ?? 9);
    if (sevDiff !== 0) return sevDiff;
    const fileDiff = a.file.localeCompare(b.file);
    if (fileDiff !== 0) return fileDiff;
    return a.line - b.line;
  });

  const countsBySeverity = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
  const countsByCategory = {};

  for (const f of sorted) {
    countsBySeverity[f.severity] = (countsBySeverity[f.severity] || 0) + 1;
    countsByCategory[f.category] = (countsByCategory[f.category] || 0) + 1;
  }

  const { riskScore, grade } = calculateRiskScore(countsBySeverity);

  return {
    findings: sorted,
    riskScore,
    grade,
    stats: {
      filesScanned: baseStats.filesScanned || 0,
      filesSkipped: baseStats.filesSkipped || 0,
      linesScanned: baseStats.linesScanned || 0,
      durationMs: Math.max(1, baseStats.durationMs || 1),
      countsBySeverity,
      countsByCategory,
    },
  };
}

/**
 * Scans a single text file/snippet and returns sanitized findings (raw secrets are never returned).
 */
export function scanText(content, filePath = 'snippet.txt', options = {}) {
  if (typeof content !== 'string') return [];

  const normalizedFile = normalizePath(filePath) || 'snippet.txt';
  const baseName = path.posix.basename(getInnerFilePath(normalizedFile));
  const inTest = isTestFile(normalizedFile);
  const findings = [];
  const seenFingerprints = new Set();

  const addFinding = ({
    rule,
    severity,
    line,
    column,
    lineText,
    rawSecret,
    likelyFalsePositive = false,
  }) => {
    const finalSeverity = inTest ? downgradeSeverity(severity) : severity;
    const dedupKey = createFileDedupKey(rule.id, normalizedFile, rawSecret);
    if (seenFingerprints.has(dedupKey)) return;
    seenFingerprints.add(dedupKey);
    const fingerprint = computeFindingFingerprint(rule.id, rawSecret);

    const maskedSecret = maskSecret(rawSecret, rule.id);
    const preview = buildMaskedPreview(lineText, rawSecret, maskedSecret);

    const findingId = crypto.randomUUID();
    if (options.secretKeyMap && options.secretSalt) {
      options.secretKeyMap.set(
        findingId,
        createEphemeralSecretKey(rule.id, rawSecret, options.secretSalt)
      );
    }

    findings.push({
      id: findingId,
      ruleId: rule.id,
      ruleName: rule.name,
      category: rule.category,
      severity: finalSeverity,
      status: 'current',
      file: normalizedFile,
      line,
      column,
      preview,
      maskedSecret,
      fingerprint,
      inTestFile: inTest,
      likelyFalsePositive,
      remediation: getRemediation(rule.remediationKey, {
        filePath: normalizedFile,
        lineText,
        rawSecret,
      }),
    });
  };

  // 1. Check file-level rule: committed .env files (not .env.example)
  if (!options.skipFileLevelRules) {
    const envRule = DETECTION_RULES.find((r) => r.id === 'committed-env-file');
    if (envRule && ENV_FILE_RE.test(baseName)) {
      addFinding({
        rule: envRule,
        severity: envRule.severity,
        line: 1,
        column: 1,
        lineText: `${baseName} (committed environment file)`,
        rawSecret: baseName,
      });
    }
  }

  if (!content.trim()) {
    return findings;
  }

  const { lines, offsets } = computeLineOffsets(content);
  // Track matched global spans [start, end] so line-level / lower-priority rules don't duplicate
  const lineMatchedSpans = new Map();
  const markLineSpan = (lineIdx, startCol, endCol) => {
    if (!lineMatchedSpans.has(lineIdx)) {
      lineMatchedSpans.set(lineIdx, []);
    }
    lineMatchedSpans.get(lineIdx).push([startCol, endCol]);
  };

  // 2. Multiline rules (Private Key blocks, Firebase Service Account JSON)
  for (const rule of DETECTION_RULES) {
    if (!rule.multiline || !rule.regex) continue;
    const re = new RegExp(rule.regex.source, rule.regex.flags);
    let match;
    while ((match = re.exec(content)) !== null) {
      const matchStart = match.index;
      const matchEnd = matchStart + match[0].length;
      const startLineIdx = findLineIndexAtOffset(offsets, matchStart);
      const endLineIdx = findLineIndexAtOffset(offsets, Math.max(matchStart, matchEnd - 1));
      const startLineText = lines[startLineIdx] || '';

      if (hasInlineIgnore(startLineText)) continue;

      // Check overlap on start line
      const startCol = matchStart - offsets[startLineIdx];
      const existingStartSpans = lineMatchedSpans.get(startLineIdx) || [];
      if (spansOverlap(startCol, startCol + 10, existingStartSpans)) {
        continue;
      }

      // Mark spans across all covered lines
      for (let li = startLineIdx; li <= endLineIdx; li += 1) {
        const lineLen = (lines[li] || '').length;
        const sCol = li === startLineIdx ? startCol : 0;
        const eCol = li === endLineIdx ? Math.min(lineLen, matchEnd - offsets[li]) : lineLen;
        markLineSpan(li, sCol, Math.max(sCol + 1, eCol));
      }

      addFinding({
        rule,
        severity: rule.severity,
        line: startLineIdx + 1,
        column: startCol + 1,
        lineText: startLineText,
        rawSecret: match[0],
      });
    }
  }

  // 3. Single-line regex rules + entropy scan
  const singleLineRules = DETECTION_RULES.filter((r) => !r.multiline && !r.fileLevel && r.regex);

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    const lineText = lines[lineIdx];
    if (!lineText || hasInlineIgnore(lineText)) continue;

    if (!lineMatchedSpans.has(lineIdx)) {
      lineMatchedSpans.set(lineIdx, []);
    }
    const spans = lineMatchedSpans.get(lineIdx);

    for (const rule of singleLineRules) {
      const re = new RegExp(rule.regex.source, rule.regex.flags);
      let match;
      while ((match = re.exec(lineText)) !== null) {
        const fullMatch = match[0];
        if (!fullMatch) {
          re.lastIndex += 1;
          continue;
        }

        const rawSecret =
          rule.extractGroup && match[rule.extractGroup] ? match[rule.extractGroup] : fullMatch;

        const matchStart = match.index;
        const matchEnd = matchStart + fullMatch.length;

        if (spansOverlap(matchStart, matchEnd, spans)) {
          continue;
        }

        if (isPlaceholderSecret(rawSecret)) {
          continue;
        }

        spans.push([matchStart, matchEnd]);

        const severity = rule.dynamicSeverity
          ? rule.dynamicSeverity(rawSecret)
          : rule.severity;

        const secretColOffset =
          rawSecret !== fullMatch && fullMatch.includes(rawSecret)
            ? matchStart + fullMatch.indexOf(rawSecret)
            : matchStart;

        addFinding({
          rule,
          severity,
          line: lineIdx + 1,
          column: secretColOffset + 1,
          lineText,
          rawSecret,
        });
      }
    }

    // 4. Entropy detection on remaining unmatched candidates on this line
    const candidates = [];
    for (const pattern of [QUOTED_CANDIDATE_RE, ASSIGNED_CANDIDATE_RE]) {
      const re = new RegExp(pattern.source, pattern.flags);
      let m;
      while ((m = re.exec(lineText)) !== null) {
        const val = m[1];
        if (!val) continue;
        const valStart = m.index + m[0].indexOf(val);
        const valEnd = valStart + val.length;
        candidates.push({ val, valStart, valEnd });
      }
    }

    for (const { val, valStart, valEnd } of candidates) {
      if (spansOverlap(valStart, valEnd, spans)) continue;
      if (isPlaceholderSecret(val)) continue;

      const contextPrefix = lineText.slice(Math.max(0, valStart - 48), valStart);
      if (isNonSecretVarContext(contextPrefix)) continue;

      const entropyResult = evaluateEntropy(val);
      if (!entropyResult) continue;

      spans.push([valStart, valEnd]);

      const hasKeyword = isSensitiveContext(contextPrefix);
      const severity = hasKeyword ? 'MEDIUM' : 'LOW';

      addFinding({
        rule: HIGH_ENTROPY_RULE_META,
        severity,
        line: lineIdx + 1,
        column: valStart + 1,
        lineText,
        rawSecret: val,
        likelyFalsePositive: !hasKeyword,
      });
    }
  }

  return findings;
}

/**
 * Scans an array of { path, content, buffer? } objects and aggregates findings, stats, and risk score.
 */
export function scanFiles(files, options = {}) {
  const startedAt = Date.now();
  const timeoutMs = options.timeoutMs ?? config.scanTimeoutMs;
  const initialSkipped = options.preSkippedCount || 0;

  let filesScanned = 0;
  let filesSkipped = initialSkipped;
  let linesScanned = 0;

  const allFindings = [];
  const seenFingerprints = new Set();

  for (const file of files) {
    if (Date.now() - startedAt > timeoutMs) {
      const err = new Error('Scan timed out after exceeding the maximum allowed duration.');
      err.statusCode = 408;
      throw err;
    }

    const filePath = normalizePath(file.path);
    const byteLength = file.buffer
      ? file.buffer.length
      : Buffer.byteLength(file.content || '', 'utf8');

    const skipCheck = shouldSkipFile(filePath, byteLength);
    if (skipCheck.skip) {
      filesSkipped += 1;
      continue;
    }

    if (file.buffer && isBinaryBuffer(file.buffer)) {
      filesSkipped += 1;
      continue;
    }

    const text =
      typeof file.content === 'string'
        ? file.content
        : file.buffer
          ? file.buffer.toString('utf8')
          : '';

    // Secondary binary guard if string contains null bytes
    if (text.slice(0, 8192).includes('\0')) {
      filesSkipped += 1;
      continue;
    }

    filesScanned += 1;
    linesScanned += text === '' ? 0 : text.split(/\r?\n/).length;

    const fileFindings = scanText(text, filePath, {
      secretKeyMap: options.secretKeyMap,
      secretSalt: options.secretSalt,
    });
    for (const finding of fileFindings) {
      if (!seenFingerprints.has(finding.fingerprint)) {
        seenFingerprints.add(finding.fingerprint);
        allFindings.push(finding);
      }
    }
  }

  return summarizeFindings(allFindings, {
    filesScanned,
    filesSkipped,
    linesScanned,
    durationMs: Date.now() - startedAt,
  });
}

function yieldEventLoop() {
  return new Promise((resolve) => setImmediate(resolve));
}

/**
 * Non-blocking async variant of scanFiles that yields to the Node.js event loop
 * every 25 scanned files so concurrent health/auth requests never stall.
 */
export async function scanFilesAsync(files, options = {}) {
  const startedAt = Date.now();
  const timeoutMs = options.timeoutMs ?? config.scanTimeoutMs;
  const initialSkipped = options.preSkippedCount || 0;
  const yieldEvery = 25;

  let filesScanned = 0;
  let filesSkipped = initialSkipped;
  let linesScanned = 0;

  const allFindings = [];
  const seenFingerprints = new Set();

  for (let i = 0; i < files.length; i += 1) {
    if (i > 0 && i % yieldEvery === 0) {
      await yieldEventLoop();
    }

    if (Date.now() - startedAt > timeoutMs) {
      const err = new Error('Scan timed out after exceeding the maximum allowed duration.');
      err.statusCode = 408;
      throw err;
    }

    const file = files[i];
    const filePath = normalizePath(file.path);
    const byteLength = file.buffer
      ? file.buffer.length
      : Buffer.byteLength(file.content || '', 'utf8');

    const skipCheck = shouldSkipFile(filePath, byteLength);
    if (skipCheck.skip) {
      filesSkipped += 1;
      continue;
    }

    if (file.buffer && isBinaryBuffer(file.buffer)) {
      filesSkipped += 1;
      continue;
    }

    const text =
      typeof file.content === 'string'
        ? file.content
        : file.buffer
          ? file.buffer.toString('utf8')
          : '';

    if (text.slice(0, 8192).includes('\0')) {
      filesSkipped += 1;
      continue;
    }

    filesScanned += 1;
    linesScanned += text === '' ? 0 : text.split(/\r?\n/).length;

    const fileFindings = scanText(text, filePath, {
      secretKeyMap: options.secretKeyMap,
      secretSalt: options.secretSalt,
    });

    for (const f of fileFindings) {
      const dedupeKey = `${f.ruleId}:${f.file}:${f.line}:${f.fingerprint}`;
      if (!seenFingerprints.has(dedupeKey)) {
        seenFingerprints.add(dedupeKey);
        allFindings.push(f);
      }
    }
  }

  return summarizeFindings(allFindings, {
    filesScanned,
    filesSkipped,
    linesScanned,
    durationMs: Date.now() - startedAt,
  });
}
