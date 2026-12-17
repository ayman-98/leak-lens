import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { config } from '../config.js';
import { buildHistoryRemediation } from '../scanner/remediation.js';
import { shouldSkipFile } from '../scanner/ignore.js';
import { scanFilesAsync, scanText, summarizeFindings } from '../scanner/scanner.js';
import { extractZipFromBuffer } from './zip.js';

const execFileAsync = promisify(execFile);

const STRICT_GITHUB_CLONE_RE =
  /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9_.-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/;
const SHELL_META_RE = /[;|&$`><\r\n\0\s]/;
const COMMIT_MARKER = '__LEAKLENS_COMMIT__';

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function sanitizeGitErrorMessage(rawMessage, token = '') {
  let msg = String(rawMessage || 'Git operation failed.');
  if (token) {
    msg = msg.split(token).join('[REDACTED]');
    const basicToken = Buffer.from(`x-access-token:${token}`).toString('base64');
    msg = msg.split(basicToken).join('[REDACTED]');
  }
  msg = msg.replace(/https:\/\/[^@\s]+@github\.com/gi, 'https://[REDACTED]@github.com');
  return msg;
}

/**
 * Strictly validates a GitHub repository URL for bare cloning.
 * Allows ONLY https://github.com/<owner>/<repo> (with optional .git).
 * Rejects non-GitHub hosts, extra paths, spaces, shell metacharacters, file://, ssh://, etc.
 */
export function parseGitHubCloneUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    throw createHttpError('Repository URL must be a string.', 400);
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || SHELL_META_RE.test(trimmed)) {
    throw createHttpError(
      'Invalid GitHub URL: spaces and special characters are not permitted.',
      400
    );
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw createHttpError(
      'Invalid GitHub URL format. Expected https://github.com/<owner>/<repo>.',
      400
    );
  }

  if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'github.com') {
    throw createHttpError(
      'Invalid GitHub URL: only https://github.com/<owner>/<repo> URLs are allowed.',
      400
    );
  }

  if (
    parsedUrl.port ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw createHttpError(
      'Invalid GitHub URL: credentials, query parameters, and fragments are not permitted.',
      400
    );
  }

  const match = trimmed.match(STRICT_GITHUB_CLONE_RE);
  if (!match) {
    throw createHttpError(
      'Invalid GitHub URL: expected https://github.com/<owner>/<repo> with no extra path segments.',
      400
    );
  }

  const owner = match[1];
  const rawRepo = match[2];
  const repo = rawRepo.endsWith('.git') ? rawRepo.slice(0, -4) : rawRepo;

  if (!owner || !repo || owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    throw createHttpError('Invalid GitHub owner or repository name.', 400);
  }

  return {
    owner,
    repo,
    cleanRepoUrl: `https://github.com/${owner}/${repo}`,
    cloneUrl: `https://github.com/${owner}/${repo}.git`,
  };
}

/**
 * Checks whether the `git` CLI is installed and runnable on the server.
 */
export async function isGitAvailable() {
  try {
    await execFileAsync('git', ['--version'], { shell: false, timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

function buildSafeGitEnv(githubToken = '') {
  const env = {
    ...process.env,
    GIT_TERMINAL_PROMPT: '0',
    GIT_ASKPASS: 'echo',
    GCM_INTERACTIVE: 'never',
  };

  if (githubToken) {
    const encoded = Buffer.from(`x-access-token:${githubToken}`).toString('base64');
    env.GIT_CONFIG_COUNT = '1';
    env.GIT_CONFIG_KEY_0 = 'http.https://github.com/.extraheader';
    env.GIT_CONFIG_VALUE_0 = `AUTHORIZATION: basic ${encoded}`;
  }

  return env;
}

function spawnBufferedCommand(cmd, args, { env, timeoutMs, maxBytes }) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      shell: false,
      env,
      windowsHide: true,
    });

    const stdoutChunks = [];
    const stderrChunks = [];
    let stdoutLen = 0;
    let settled = false;

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGKILL');
      reject(createHttpError('Git command timed out.', 408));
    }, timeoutMs);

    child.stdout.on('data', (chunk) => {
      stdoutLen += chunk.length;
      if (maxBytes && stdoutLen > maxBytes) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          child.kill('SIGKILL');
          reject(createHttpError('Repository archive exceeds maximum size limit.', 413));
        }
        return;
      }
      stdoutChunks.push(chunk);
    });

    child.stderr.on('data', (chunk) => {
      if (stderrChunks.length < 32) {
        stderrChunks.push(chunk);
      }
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({
        code,
        stdout: Buffer.concat(stdoutChunks),
        stderr: Buffer.concat(stderrChunks).toString('utf8'),
      });
    });
  });
}

async function getDirectorySizeBytes(dirPath) {
  let total = 0;
  const entries = await fs.readdir(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += await getDirectorySizeBytes(full);
    } else if (entry.isFile()) {
      const stat = await fs.stat(full);
      total += stat.size;
    }
  }
  return total;
}

function unquoteGitPath(rawPath) {
  let p = String(rawPath || '').trim();
  if (p.startsWith('"') && p.endsWith('"')) {
    p = p.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\');
  }
  if (p.startsWith('b/')) {
    p = p.slice(2);
  }
  return p;
}

/**
 * Scans a local Git repository (bare or working tree) for secrets across its latest HEAD
 * and its entire commit history (added lines only), deduplicating identical raw secrets.
 * Works completely offline on local repo paths as well as freshly cloned bare repos.
 */
export async function scanLocalGitRepoHistory(repoPath, options = {}) {
  const startedAt = Date.now();
  const maxCommits = options.maxCommits ?? config.maxHistoryCommits;
  const maxDiffBytes = options.maxDiffBytes ?? config.maxHistoryDiffBytes;
  const timeoutMs = options.timeoutMs ?? config.historyTimeoutMs;
  const maxRepoSizeBytes = options.maxRepoSizeBytes ?? config.maxRepoSizeBytes;

  const emptyHooksDir = await fs.mkdtemp(path.join(os.tmpdir(), 'leaklens-hooks-'));
  const safeEnv = buildSafeGitEnv('');
  const secretSalt = crypto.randomBytes(16).toString('hex');
  const currentSecretKeyMap = new Map();
  const historySecretKeyMap = new Map();

  try {
    // 1. Scan latest HEAD files via git archive --format=zip HEAD
    let currentFindings = [];
    let currentManifestFiles = [];
    let currentStats = {
      filesScanned: 0,
      filesSkipped: 0,
      linesScanned: 0,
    };

    try {
      const archiveRes = await spawnBufferedCommand(
        'git',
        ['-C', repoPath, '-c', `core.hooksPath=${emptyHooksDir}`, 'archive', '--format=zip', 'HEAD'],
        {
          env: safeEnv,
          timeoutMs: Math.min(timeoutMs, 30000),
          maxBytes: maxRepoSizeBytes,
        }
      );

      if (archiveRes.code === 0 && archiveRes.stdout.length > 0) {
        const extracted = extractZipFromBuffer(archiveRes.stdout, {
          archiveName: options.archiveName || 'repo.zip',
          includeDependencyFiles: Boolean(options.includeDependencyFiles),
        });
        if (options.includeDependencyFiles) {
          const manifestNames = new Set([
            'package.json',
            'package-lock.json',
            'requirements.txt',
            'pom.xml',
          ]);
          currentManifestFiles = [
            ...extracted.files.filter((f) =>
              manifestNames.has(f.path.split('/').pop()?.toLowerCase() || '')
            ),
            ...(extracted.dependencyFiles || []),
          ];
        }
        const currentScan = await scanFilesAsync(extracted.files, {
          preSkippedCount: extracted.preSkippedCount,
          secretKeyMap: currentSecretKeyMap,
          secretSalt,
        });
        currentFindings = currentScan.findings;
        currentStats = currentScan.stats;
      }
    } catch (archiveErr) {
      if (archiveErr?.statusCode === 413) {
        throw archiveErr;
      }
      // Empty repos without HEAD simply have 0 current files
    }

    // 2. Stream git log history across all refs (added lines only, never author name/email)
    let commitsScanned = 0;
    let historyTruncated = false;
    let truncationReason = '';
    let totalDiffBytes = 0;

    // Group raw history occurrences by ephemeralSecretKey
    const historyBySecretKey = new Map();

    await new Promise((resolve, reject) => {
      const logArgs = [
        '-C',
        repoPath,
        '-c',
        `core.hooksPath=${emptyHooksDir}`,
        'log',
        '--all',
        '-p',
        '--no-color',
        '--diff-filter=AM',
        '--no-renames',
        '-n',
        String(maxCommits + 1),
        `--format=${COMMIT_MARKER}%h%x00%aI%x00%s`,
      ];

      const child = spawn('git', logArgs, {
        shell: false,
        env: safeEnv,
        windowsHide: true,
      });

      let currentCommit = null;
      let currentFile = null;
      let currentLineNum = 0;
      let inSkipFile = false;
      let seenEnvForCommitFile = false;
      let addedBuffer = [];
      let addedBlockStartLine = 1;
      let leftover = '';
      let stoppedEarly = false;
      let stderrStr = '';

      const flushAddedBuffer = () => {
        if (!currentCommit || !currentFile || inSkipFile || addedBuffer.length === 0) {
          addedBuffer = [];
          return;
        }

        const blockText = addedBuffer.join('\n');
        const startLine = addedBlockStartLine;
        const commitSnapshot = currentCommit;
        const fileSnapshot = currentFile;
        const skipEnv = seenEnvForCommitFile;
        seenEnvForCommitFile = true;
        addedBuffer = [];

        const found = scanText(blockText, fileSnapshot, {
          secretKeyMap: historySecretKeyMap,
          secretSalt,
          skipFileLevelRules: skipEnv,
        });

        for (const f of found) {
          const secretKey = historySecretKeyMap.get(f.id);
          if (!secretKey) continue;
          const actualLine = startLine + f.line - 1;
          const occurrenceMeta = {
            hash: commitSnapshot.hash,
            date: commitSnapshot.date,
            file: f.file,
            line: actualLine,
          };

          if (!historyBySecretKey.has(secretKey)) {
            historyBySecretKey.set(secretKey, {
              representative: { ...f, line: actualLine },
              // git log yields newest commit first -> first encountered is lastSeenCommit
              lastSeenCommit: { hash: commitSnapshot.hash, date: commitSnapshot.date },
              firstSeenCommit: { hash: commitSnapshot.hash, date: commitSnapshot.date },
              occurrences: 1,
              exampleCommits: [occurrenceMeta],
              seenExampleHashes: new Set([commitSnapshot.hash]),
            });
          } else {
            const entry = historyBySecretKey.get(secretKey);
            entry.occurrences += 1;
            // Older commit encountered later becomes firstSeenCommit
            entry.firstSeenCommit = { hash: commitSnapshot.hash, date: commitSnapshot.date };
            if (
              entry.exampleCommits.length < 5 &&
              !entry.seenExampleHashes.has(commitSnapshot.hash)
            ) {
              entry.seenExampleHashes.add(commitSnapshot.hash);
              entry.exampleCommits.push(occurrenceMeta);
            }
          }
        }
      };

      const processLine = (rawLine) => {
        const line = rawLine.endsWith('\r') ? rawLine.slice(0, -1) : rawLine;

        if (line.startsWith(COMMIT_MARKER)) {
          flushAddedBuffer();
          const payload = line.slice(COMMIT_MARKER.length);
          const [hash, date] = payload.split('\0');

          if (commitsScanned >= maxCommits) {
            historyTruncated = true;
            truncationReason = `History scan reached the ${maxCommits} commit limit; older commits were skipped.`;
            stoppedEarly = true;
            child.kill('SIGKILL');
            return;
          }

          commitsScanned += 1;
          currentCommit = { hash: hash || '', date: date || '' };
          currentFile = null;
          currentLineNum = 0;
          inSkipFile = false;
          seenEnvForCommitFile = false;
          return;
        }

        if (line.startsWith('diff --git ')) {
          flushAddedBuffer();
          currentFile = null;
          currentLineNum = 0;
          inSkipFile = false;
          seenEnvForCommitFile = false;
          return;
        }

        if (line.startsWith('+++ ')) {
          flushAddedBuffer();
          const targetPath = line.slice(4);
          if (targetPath === '/dev/null') {
            currentFile = null;
            inSkipFile = true;
            return;
          }
          currentFile = unquoteGitPath(targetPath);
          inSkipFile = shouldSkipFile(currentFile, 0).skip;
          seenEnvForCommitFile = false;
          return;
        }

        if (line.startsWith('Binary files ') && line.endsWith(' differ')) {
          flushAddedBuffer();
          inSkipFile = true;
          return;
        }

        if (line.startsWith('@@ ')) {
          flushAddedBuffer();
          const hunkMatch = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/);
          if (hunkMatch) {
            currentLineNum = Number.parseInt(hunkMatch[1], 10) - 1;
          }
          return;
        }

        if (!currentCommit || !currentFile || inSkipFile) {
          return;
        }

        if (line.startsWith('+') && !line.startsWith('+++')) {
          currentLineNum += 1;
          const addedText = line.slice(1);
          if (addedText.includes('\0')) {
            addedBuffer = [];
            inSkipFile = true;
            return;
          }
          if (addedBuffer.length === 0) {
            addedBlockStartLine = currentLineNum;
          }
          addedBuffer.push(addedText);
          return;
        }

        if (line.startsWith(' ')) {
          flushAddedBuffer();
          currentLineNum += 1;
          return;
        }

        if (line.startsWith('-') && !line.startsWith('---')) {
          flushAddedBuffer();
          // Deleted lines are not scanned and do not advance new-file line number
        }
      };

      const timer = setTimeout(() => {
        historyTruncated = true;
        truncationReason = `History scan timed out after ${Math.round(timeoutMs / 1000)}s; partial results returned.`;
        stoppedEarly = true;
        child.kill('SIGKILL');
      }, timeoutMs);

      child.stdout.on('data', (chunk) => {
        if (stoppedEarly) return;
        totalDiffBytes += chunk.length;
        if (totalDiffBytes > maxDiffBytes) {
          historyTruncated = true;
          truncationReason = `History diff exceeded the ${Math.round(maxDiffBytes / (1024 * 1024))} MB limit; partial results returned.`;
          stoppedEarly = true;
          child.kill('SIGKILL');
          return;
        }

        const text = leftover + chunk.toString('utf8');
        const parts = text.split('\n');
        leftover = parts.pop() || '';
        for (const part of parts) {
          if (stoppedEarly) break;
          processLine(part);
        }
      });

      child.stderr.on('data', (chunk) => {
        if (stderrStr.length < 2048) {
          stderrStr += chunk.toString('utf8');
        }
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        reject(err);
      });

      child.on('close', (code) => {
        clearTimeout(timer);
        if (!stoppedEarly && leftover) {
          processLine(leftover);
        }
        flushAddedBuffer();

        if (!stoppedEarly && code !== 0 && commitsScanned === 0 && stderrStr.trim()) {
          // Empty repo without commits has "does not have any commits yet"
          if (!stderrStr.toLowerCase().includes('does not have any commits yet')) {
            return reject(createHttpError('Failed to read Git commit history.', 500));
          }
        }
        return resolve();
      });
    });

    // 3. Merge current HEAD findings and history findings
    const currentSecretKeys = new Set(currentSecretKeyMap.values());
    const mergedFindings = [];

    for (const f of currentFindings) {
      const secretKey = currentSecretKeyMap.get(f.id);
      const histEntry = secretKey ? historyBySecretKey.get(secretKey) : null;
      mergedFindings.push({
        ...f,
        status: 'current',
        ...(histEntry
          ? {
              commit: histEntry.lastSeenCommit,
              firstSeenCommit: histEntry.firstSeenCommit,
              lastSeenCommit: histEntry.lastSeenCommit,
              occurrences: histEntry.occurrences,
              exampleCommits: histEntry.exampleCommits,
            }
          : {}),
      });
    }

    for (const [secretKey, histEntry] of historyBySecretKey.entries()) {
      if (currentSecretKeys.has(secretKey)) {
        continue;
      }

      const rep = histEntry.representative;
      mergedFindings.push({
        ...rep,
        status: 'history-only',
        commit: histEntry.lastSeenCommit,
        firstSeenCommit: histEntry.firstSeenCommit,
        lastSeenCommit: histEntry.lastSeenCommit,
        occurrences: histEntry.occurrences,
        exampleCommits: histEntry.exampleCommits,
        remediation: buildHistoryRemediation({
          ruleName: rep.ruleName,
          filePath: rep.file,
          baseRemediation: rep.remediation,
        }),
      });
    }

    const summary = summarizeFindings(mergedFindings, {
      ...currentStats,
      durationMs: Date.now() - startedAt,
    });

    return {
      ...summary,
      manifestFiles: currentManifestFiles,
      scanHistory: true,
      commitsScanned,
      historyTruncated,
      historyWarning: truncationReason || null,
    };
  } finally {
    currentSecretKeyMap.clear();
    historySecretKeyMap.clear();
    await fs.rm(emptyHooksDir, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * Safely bare-clones a GitHub repository into a unique temp directory (deleting it in `finally`)
 * and runs latest-files + commit history scanning.
 */
export async function cloneAndScanGitHubHistory(rawRepoUrl, options = {}) {
  const { owner, repo, cleanRepoUrl, cloneUrl } = parseGitHubCloneUrl(rawRepoUrl);

  const gitInstalled = await isGitAvailable();
  if (!gitInstalled) {
    return {
      gitAvailable: false,
      cleanRepoUrl,
      sourceName: `${owner}/${repo}`,
    };
  }

  const timeoutMs = options.timeoutMs ?? config.historyTimeoutMs;
  const maxRepoSizeBytes = options.maxRepoSizeBytes ?? config.maxRepoSizeBytes;
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'leaklens-clone-'));
  const bareDir = path.join(tmpDir, 'repo.git');
  const emptyHooksDir = path.join(tmpDir, 'empty-hooks');
  const token = config.githubToken || '';

  try {
    await fs.mkdir(emptyHooksDir, { recursive: true });
    const safeEnv = buildSafeGitEnv(token);

    const cloneArgs = [
      '-c',
      `core.hooksPath=${emptyHooksDir}`,
      'clone',
      '--bare',
      '--no-tags',
      cloneUrl,
      bareDir,
    ];

    const cloneResult = await spawnBufferedCommand('git', cloneArgs, {
      env: safeEnv,
      timeoutMs,
      maxBytes: null,
    });

    if (cloneResult.code !== 0) {
      const safeStderr = sanitizeGitErrorMessage(cloneResult.stderr, token).toLowerCase();
      if (
        safeStderr.includes('not found') ||
        safeStderr.includes('authentication failed') ||
        safeStderr.includes('could not read username') ||
        safeStderr.includes('repository not found')
      ) {
        throw createHttpError(
          `Repository "${owner}/${repo}" was not found or is private. Configure a valid GITHUB_TOKEN on the server for private repositories.`,
          404
        );
      }
      if (safeStderr.includes('rate limit') || safeStderr.includes('429') || safeStderr.includes('403')) {
        throw createHttpError(
          'GitHub rate limit exceeded while cloning repository. Please try again later.',
          429
        );
      }
      throw createHttpError('Failed to clone GitHub repository for history scanning.', 502);
    }

    const repoSizeBytes = await getDirectorySizeBytes(bareDir);
    if (repoSizeBytes > maxRepoSizeBytes) {
      throw createHttpError(
        `Repository bare clone exceeds the maximum allowed size of ${config.maxRepoSizeMb} MB.`,
        413
      );
    }

    const scanOutput = await scanLocalGitRepoHistory(bareDir, {
      ...options,
      archiveName: `${owner}-${repo}.zip`,
      timeoutMs,
      maxRepoSizeBytes,
    });

    return {
      gitAvailable: true,
      cleanRepoUrl,
      sourceName: `${owner}/${repo}`,
      ...scanOutput,
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
