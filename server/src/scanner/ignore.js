import path from 'node:path';
import { config } from '../config.js';

export const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  'vendor',
  '__pycache__',
  '.venv',
  'coverage',
]);

export const IGNORED_FILENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  '.ds_store',
  'thumbs.db',
]);

export const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff', '.svg',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.zip', '.tar', '.gz', '.bz2', '.7z', '.rar', '.xz',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.class', '.jar', '.wasm',
  '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv', '.webm',
  '.sqlite', '.db',
]);

const PLACEHOLDER_SUBSTRINGS = [
  'example',
  'your_',
  'xxxx',
  'changeme',
  'placeholder',
  '<',
  '${',
  'process.env',
  'dummy',
  'sample',
];

const TEST_PATH_SEGMENT_RE = /(^|[\\/])(tests?|specs?|__tests__|fixtures?|mocks?)([\\/]|$)/i;
const TEST_FILENAME_RE = /\.(test|spec)\.[^.]+$/i;

/**
 * Normalizes path separators to forward slashes.
 */
export function normalizePath(filePath) {
  return String(filePath || '').replace(/\\/g, '/').replace(/^\/+/, '');
}

/**
 * Extracts the inner file path when nested archive breadcrumbs ("a.zip > b.zip > dir/file.js") are present.
 */
export function getInnerFilePath(filePath) {
  const normalized = normalizePath(filePath);
  const idx = normalized.lastIndexOf(' > ');
  return idx === -1 ? normalized : normalized.slice(idx + 3);
}

/**
 * Checks whether a Buffer or string appears binary (null byte in first 8KB).
 */
export function isBinaryBuffer(buffer) {
  const limit = Math.min(buffer.length, 8192);
  for (let i = 0; i < limit; i += 1) {
    if (buffer[i] === 0) return true;
  }
  return false;
}

/**
 * Checks whether a file path should be skipped completely.
 */
export function shouldSkipFile(filePath, byteLength = 0) {
  const innerPath = getInnerFilePath(filePath);
  const parts = innerPath.split('/');
  const baseName = (parts[parts.length - 1] || '').toLowerCase();

  for (const part of parts.slice(0, -1)) {
    if (IGNORED_DIRS.has(part.toLowerCase())) {
      return { skip: true, reason: 'ignored-directory' };
    }
  }

  if (IGNORED_FILENAMES.has(baseName)) {
    return { skip: true, reason: 'lockfile-or-metadata' };
  }

  if (baseName.endsWith('.min.js') || baseName.endsWith('.min.css') || baseName.endsWith('.map')) {
    return { skip: true, reason: 'minified-or-sourcemap' };
  }

  const ext = path.posix.extname(baseName);
  if (BINARY_EXTENSIONS.has(ext)) {
    return { skip: true, reason: 'binary-extension' };
  }

  if (byteLength > config.maxFileSizeBytes) {
    return { skip: true, reason: 'file-too-large' };
  }

  return { skip: false, reason: null };
}

/**
 * Detects whether a file is inside a test / fixture / mock folder or has a test filename.
 */
export function isTestFile(filePath) {
  const innerPath = getInnerFilePath(filePath);
  const baseName = innerPath.split('/').pop() || '';
  return TEST_PATH_SEGMENT_RE.test(innerPath) || TEST_FILENAME_RE.test(baseName);
}

/**
 * Checks if a matched secret value is an obvious placeholder or repeated character.
 */
export function isPlaceholderSecret(value) {
  if (!value || typeof value !== 'string') return true;
  const trimmed = value.trim();
  if (!trimmed) return true;

  // Canonical AWS sample key ID: still flag if committed/left in code or test fixtures
  if (trimmed === 'AKIA' + 'IOSFODNN7EXAMPLE') {
    return false;
  }

  const lower = trimmed.toLowerCase();
  for (const needle of PLACEHOLDER_SUBSTRINGS) {
    if (lower.includes(needle)) {
      return true;
    }
  }

  // All one repeated character (e.g. "aaaaaaaaaaaa", "0000000000")
  if (/^(.)\1+$/.test(trimmed)) {
    return true;
  }

  return false;
}

/**
 * Checks whether a source line contains an inline LeakLens suppression comment.
 */
export function hasInlineIgnore(lineText) {
  return typeof lineText === 'string' && lineText.includes('leaklens:ignore');
}

const SEVERITY_DOWNGRADE = {
  CRITICAL: 'HIGH',
  HIGH: 'MEDIUM',
  MEDIUM: 'LOW',
  LOW: 'LOW',
};

export function downgradeSeverity(severity) {
  return SEVERITY_DOWNGRADE[severity] || 'LOW';
}
