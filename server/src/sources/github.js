import { config } from '../config.js';
import { extractZipFromBuffer } from './zip.js';

const GITHUB_URL_RE =
  /^https:\/\/github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/tree\/([A-Za-z0-9_./-]+))?\/?$/;

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Strictly validates a GitHub repository URL to prevent SSRF.
 * Only https://github.com/{owner}/{repo} (optionally /tree/{branch}) is allowed.
 */
export function parseGitHubUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    throw createHttpError('Repository URL must be a string.', 400);
  }

  const trimmed = rawUrl.trim();
  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw createHttpError('Invalid GitHub URL format. Expected https://github.com/owner/repo.', 400);
  }

  if (parsedUrl.protocol !== 'https:' || parsedUrl.hostname !== 'github.com') {
    throw createHttpError(
      'Invalid GitHub URL: only https://github.com/{owner}/{repo} URLs are allowed.',
      400
    );
  }

  if (parsedUrl.port || parsedUrl.username || parsedUrl.password || parsedUrl.search || parsedUrl.hash) {
    throw createHttpError(
      'Invalid GitHub URL: query parameters, credentials, and fragments are not permitted.',
      400
    );
  }

  const match = trimmed.match(GITHUB_URL_RE);
  if (!match) {
    throw createHttpError(
      'Invalid GitHub repository URL. Use https://github.com/{owner}/{repo} or .../tree/{branch}.',
      400
    );
  }

  const owner = match[1];
  const repo = match[2];
  const branch = match[3] || null;

  if (owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    throw createHttpError('Invalid GitHub owner or repository name.', 400);
  }
  if (branch && branch.includes('..')) {
    throw createHttpError('Invalid branch name in GitHub URL.', 400);
  }

  return { owner, repo, branch };
}

/**
 * Reads a Web ReadableStream with a hard byte limit, aborting immediately if exceeded.
 */
async function readResponseWithLimit(response, maxBytes, abortController) {
  const contentLengthHeader = response.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      abortController.abort();
      throw createHttpError(
        `Repository archive exceeds the maximum size limit of ${config.maxUploadMb} MB.`,
        413
      );
    }
  }

  if (!response.body) {
    throw createHttpError('Empty response body received from GitHub.', 502);
  }

  const reader = response.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > maxBytes) {
      abortController.abort();
      await reader.cancel().catch(() => {});
      throw createHttpError(
        `Repository archive exceeds the maximum size limit of ${config.maxUploadMb} MB.`,
        413
      );
    }
    chunks.push(Buffer.from(value));
  }

  return Buffer.concat(chunks, totalBytes);
}

/**
 * Downloads a public GitHub repository zipball safely and extracts it in memory.
 */
export async function fetchGitHubRepoFiles(repoUrl, options = {}) {
  const { owner, repo, branch } = parseGitHubUrl(repoUrl);
  const encodedRef = branch ? `/${encodeURIComponent(branch)}` : '';
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/zipball${encodedRef}`;

  const abortController = new AbortController();
  const timer = setTimeout(() => abortController.abort(), 30000);

  try {
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'LeakLens-Secret-Scanner/1.0',
    };
    if (config.githubToken) {
      headers.Authorization = `Bearer ${config.githubToken}`;
    }

    const initialRes = await fetch(apiUrl, {
      method: 'GET',
      headers,
      redirect: 'manual',
      signal: abortController.signal,
    });

    let downloadRes = initialRes;

    if (initialRes.status >= 300 && initialRes.status < 400) {
      const location = initialRes.headers.get('location');
      if (!location) {
        throw createHttpError('GitHub returned a redirect without a location header.', 502);
      }

      let redirectUrl;
      try {
        redirectUrl = new URL(location);
      } catch {
        throw createHttpError('GitHub returned an invalid redirect URL.', 502);
      }

      // SSRF protection: only follow redirects to codeload.github.com over HTTPS
      if (redirectUrl.protocol !== 'https:' || redirectUrl.hostname !== 'codeload.github.com') {
        throw createHttpError(
          `Blocked unexpected redirect host "${redirectUrl.hostname}" from GitHub API.`,
          502
        );
      }

      downloadRes = await fetch(redirectUrl.toString(), {
        method: 'GET',
        headers: { 'User-Agent': 'LeakLens-Secret-Scanner/1.0' },
        redirect: 'error',
        signal: abortController.signal,
      });
    }

    if (downloadRes.status === 404) {
      throw createHttpError(
        `Repository "${owner}/${repo}"${branch ? ` (branch: ${branch})` : ''} was not found or is private.`,
        404
      );
    }

    if (downloadRes.status === 403 || downloadRes.status === 429) {
      throw createHttpError(
        'GitHub API rate limit exceeded. Configure a GITHUB_TOKEN on the server or try again later.',
        downloadRes.status
      );
    }

    if (!downloadRes.ok) {
      throw createHttpError(
        `Failed to fetch repository from GitHub (status ${downloadRes.status}).`,
        502
      );
    }

    const zipBuffer = await readResponseWithLimit(downloadRes, config.maxUploadBytes, abortController);
    const extracted = extractZipFromBuffer(zipBuffer, {
      archiveName: `${owner}-${repo}.zip`,
      includeDependencyFiles: Boolean(options.includeDependencyFiles),
    });

    return {
      sourceName: branch ? `${owner}/${repo}@${branch}` : `${owner}/${repo}`,
      repoUrl: `https://github.com/${owner}/${repo}`,
      ...extracted,
    };
  } catch (err) {
    if (err.name === 'AbortError') {
      throw createHttpError('GitHub repository download timed out after 30 seconds.', 408);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}
