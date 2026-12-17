import AdmZip from 'adm-zip';
import zlib from 'node:zlib';
import { config } from '../config.js';
import { getInnerFilePath, isBinaryBuffer, normalizePath, shouldSkipFile } from '../scanner/ignore.js';

export const MAX_ARCHIVE_DEPTH = 3;

function createHttpError(message, statusCode) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Validates an entry path against Zip-Slip (path traversal / absolute paths).
 */
export function assertSafeZipEntryPath(rawEntryName) {
  const raw = String(rawEntryName || '');
  if (raw.startsWith('/') || raw.startsWith('\\') || /^[a-zA-Z]:/.test(raw)) {
    throw createHttpError(`Unsafe archive entry path detected (absolute path): ${raw}`, 400);
  }
  const normalized = normalizePath(raw);
  const segments = normalized.split('/');
  if (segments.some((seg) => seg === '..')) {
    throw createHttpError(`Unsafe archive entry path detected (path traversal): ${raw}`, 400);
  }
  return normalized;
}

/**
 * Strips a single common top-level directory from root-level entries if all entries share it.
 */
function stripCommonTopLevelDir(items) {
  if (items.length === 0) return items;
  const firstSegments = items.map((item) => {
    const parts = item.path.split('/');
    return parts.length > 1 ? parts[0] : null;
  });

  if (firstSegments.some((seg) => !seg)) {
    return items;
  }

  const candidate = firstSegments[0];
  if (firstSegments.every((seg) => seg === candidate)) {
    const prefixLen = candidate.length + 1;
    return items.map((item) => ({
      ...item,
      path: item.path.slice(prefixLen),
    }));
  }
  return items;
}

/**
 * Returns the archive kind if the filename is a supported nested archive, or null.
 */
export function getArchiveKind(filePath) {
  const lower = String(filePath || '').toLowerCase();
  if (lower.endsWith('.zip')) return 'zip';
  if (lower.endsWith('.tar.gz') || lower.endsWith('.tgz')) return 'tar.gz';
  if (lower.endsWith('.tar')) return 'tar';
  if (lower.endsWith('.gz')) return 'gz';
  return null;
}

function readNullTerminatedAscii(buf, start, end) {
  const slice = buf.subarray(start, end);
  const nullIdx = slice.indexOf(0);
  return slice.subarray(0, nullIdx === -1 ? slice.length : nullIdx).toString('utf8');
}

/**
 * Parses a USTAR/POSIX tar buffer into [{ entryName, isDirectory, dataBuffer }].
 */
function parseTarEntries(tarBuffer) {
  const entries = [];
  let offset = 0;

  while (offset + 512 <= tarBuffer.length) {
    const header = tarBuffer.subarray(offset, offset + 512);
    offset += 512;

    // Two zero blocks signal end of tar archive
    if (header.every((b) => b === 0)) {
      break;
    }

    const rawName = readNullTerminatedAscii(header, 0, 100);
    const rawPrefix = readNullTerminatedAscii(header, 345, 500);
    const fullName = rawPrefix ? `${rawPrefix}/${rawName}` : rawName;

    const sizeOctal = readNullTerminatedAscii(header, 124, 136).trim();
    const fileSize = sizeOctal ? parseInt(sizeOctal, 8) : 0;
    if (!Number.isFinite(fileSize) || fileSize < 0) {
      throw createHttpError('Invalid TAR archive entry size.', 400);
    }

    const typeFlag = String.fromCharCode(header[156] || 0);
    const dataBlocksBytes = Math.ceil(fileSize / 512) * 512;
    const dataBuffer = tarBuffer.subarray(offset, Math.min(tarBuffer.length, offset + fileSize));
    offset += dataBlocksBytes;

    // Skip PAX extended headers ('x', 'g') and GNU longname metadata ('L', 'K')
    if (typeFlag === 'x' || typeFlag === 'g' || typeFlag === 'L' || typeFlag === 'K') {
      continue;
    }

    const isDirectory = typeFlag === '5' || fullName.endsWith('/');
    entries.push({ entryName: fullName, isDirectory, dataBuffer });
  }

  return entries;
}

function gunzipWithLimit(gzBuffer, remainingBudget) {
  const limit = Math.max(0, remainingBudget);
  try {
    return zlib.gunzipSync(gzBuffer, { maxOutputLength: limit });
  } catch (err) {
    if (err?.code === 'ERR_BUFFER_TOO_LARGE') {
      throw createHttpError(
        `Extracted size exceeds maximum allowed limit of ${config.maxExtractedMb} MB.`,
        413
      );
    }
    throw createHttpError('Invalid or corrupted gzip archive.', 400);
  }
}

function addExtractedBytes(state, byteCount) {
  state.totalExtractedBytes += byteCount;
  if (state.totalExtractedBytes > config.maxExtractedBytes) {
    throw createHttpError(
      `Extracted size exceeds maximum allowed limit of ${config.maxExtractedMb} MB.`,
      413
    );
  }
}

function incrementEntryCount(state, count = 1) {
  state.totalEntriesCount += count;
  if (state.totalEntriesCount > config.maxFiles) {
    throw createHttpError(
      `Archive contains more than the maximum allowed ${config.maxFiles} entries.`,
      413
    );
  }
}

function formatDisplayPath(archiveChain, entryPath) {
  return archiveChain ? `${archiveChain} > ${entryPath}` : entryPath;
}

/**
 * Recursively extracts an archive buffer (.zip, .tar, .tar.gz, .tgz, .gz) in memory.
 */
function extractArchiveRecursive(buffer, archiveKind, options, state) {
  const { depth, archiveChain, rootArchiveName } = options;

  if (archiveKind === 'gz') {
    const remaining = config.maxExtractedBytes - state.totalExtractedBytes;
    const decompressed = gunzipWithLimit(buffer, remaining);
    if (buffer.length > 0 && decompressed.length / buffer.length > 100) {
      throw createHttpError('Archive rejected: suspicious gzip compression ratio (>100:1).', 413);
    }
    addExtractedBytes(state, decompressed.length);
    incrementEntryCount(state, 1);

    const innerName = archiveChain
      ? archiveChain.split(' > ').pop().replace(/\.gz$/i, '') || 'extracted'
      : 'extracted';
    const safeInner = assertSafeZipEntryPath(innerName);
    const displayPath = formatDisplayPath(archiveChain, safeInner);

    if (shouldSkipFile(displayPath, decompressed.length).skip || isBinaryBuffer(decompressed)) {
      state.preSkippedCount += 1;
      return;
    }

    state.files.push({ path: displayPath, content: decompressed.toString('utf8') });
    return;
  }

  let normalizedEntries = [];

  if (archiveKind === 'zip') {
    let zip;
    try {
      zip = new AdmZip(buffer);
    } catch {
      throw createHttpError('Invalid or corrupted ZIP archive.', 400);
    }

    const rawEntries = zip.getEntries();
    incrementEntryCount(state, rawEntries.length);

    let declaredSum = 0;
    const preChecked = [];
    for (const entry of rawEntries) {
      const safePath = assertSafeZipEntryPath(entry.entryName);
      if (entry.isDirectory || !safePath) continue;

      const declaredSize = entry.header?.size || 0;
      const compressedSize = entry.header?.compressedSize || 0;

      if (compressedSize > 0 && declaredSize / compressedSize > 100) {
        throw createHttpError(
          `Archive rejected: suspicious compression ratio (>100:1) on entry "${safePath}".`,
          413
        );
      }
      if (compressedSize === 0 && declaredSize > 1024 * 1024) {
        throw createHttpError(
          `Archive rejected: suspicious entry size metadata on "${safePath}".`,
          413
        );
      }

      declaredSum += declaredSize;
      if (state.totalExtractedBytes + declaredSum > config.maxExtractedBytes) {
        throw createHttpError(
          `Extracted size exceeds maximum allowed limit of ${config.maxExtractedMb} MB.`,
          413
        );
      }

      preChecked.push({
        path: safePath,
        compressedSize,
        declaredSize,
        getData: () => entry.getData(),
      });
    }

    normalizedEntries = depth === 0 ? stripCommonTopLevelDir(preChecked) : preChecked;
  } else {
    // tar or tar.gz / tgz
    let tarBuffer = buffer;
    if (archiveKind === 'tar.gz') {
      const remaining = config.maxExtractedBytes - state.totalExtractedBytes;
      tarBuffer = gunzipWithLimit(buffer, remaining);
      if (buffer.length > 0 && tarBuffer.length / buffer.length > 100) {
        throw createHttpError('Archive rejected: suspicious gzip compression ratio (>100:1).', 413);
      }
    }

    const tarEntries = parseTarEntries(tarBuffer);
    incrementEntryCount(state, tarEntries.length);

    const preChecked = [];
    for (const entry of tarEntries) {
      const safePath = assertSafeZipEntryPath(entry.entryName);
      if (entry.isDirectory || !safePath) continue;
      preChecked.push({
        path: safePath,
        compressedSize: entry.dataBuffer.length,
        declaredSize: entry.dataBuffer.length,
        getData: () => entry.dataBuffer,
      });
    }
    normalizedEntries = depth === 0 ? stripCommonTopLevelDir(preChecked) : preChecked;
  }

  for (const item of normalizedEntries) {
    const nestedKind = getArchiveKind(item.path);

    if (nestedKind) {
      if (depth >= MAX_ARCHIVE_DEPTH) {
        state.preSkippedCount += 1;
        continue;
      }

      let nestedBuffer;
      try {
        nestedBuffer = item.getData();
      } catch {
        state.preSkippedCount += 1;
        continue;
      }

      addExtractedBytes(state, nestedBuffer.length);
      if (item.compressedSize > 0 && nestedBuffer.length / item.compressedSize > 100) {
        throw createHttpError(
          `Archive rejected: actual compression ratio (>100:1) exceeded on "${item.path}".`,
          413
        );
      }

      const nextChain = archiveChain
        ? `${archiveChain} > ${item.path}`
        : rootArchiveName
          ? `${rootArchiveName} > ${item.path}`
          : item.path;

      extractArchiveRecursive(
        nestedBuffer,
        nestedKind,
        {
          depth: depth + 1,
          archiveChain: nextChain,
          rootArchiveName,
        },
        state
      );
      continue;
    }

    const displayPath = formatDisplayPath(archiveChain, item.path);
    const innerPath = getInnerFilePath(displayPath);
    const baseName = innerPath.split('/').pop()?.toLowerCase() || '';
    const skipCheck = shouldSkipFile(displayPath, item.declaredSize);
    const collectLockfile =
      state.includeDependencyFiles &&
      skipCheck.skip &&
      skipCheck.reason === 'lockfile-or-metadata' &&
      baseName === 'package-lock.json' &&
      item.declaredSize <= 5 * 1024 * 1024;

    if (skipCheck.skip && !collectLockfile) {
      state.preSkippedCount += 1;
      continue;
    }

    let dataBuffer;
    try {
      dataBuffer = item.getData();
    } catch {
      state.preSkippedCount += 1;
      continue;
    }

    addExtractedBytes(state, dataBuffer.length);

    if (item.compressedSize > 0 && dataBuffer.length / item.compressedSize > 100) {
      throw createHttpError(
        `Archive rejected: actual compression ratio (>100:1) exceeded on "${displayPath}".`,
        413
      );
    }

    if (collectLockfile) {
      state.preSkippedCount += 1;
      if (dataBuffer.length <= 5 * 1024 * 1024 && !isBinaryBuffer(dataBuffer)) {
        state.dependencyFiles.push({
          path: displayPath,
          content: dataBuffer.toString('utf8'),
        });
      }
      continue;
    }

    if (dataBuffer.length > config.maxFileSizeBytes || isBinaryBuffer(dataBuffer)) {
      state.preSkippedCount += 1;
      continue;
    }

    state.files.push({
      path: displayPath,
      content: dataBuffer.toString('utf8'),
    });
  }
}

/**
 * Safely extracts a ZIP Buffer (and nested archives up to depth 3) in memory
 * with Zip-Slip and Zip-Bomb protections.
 * Returns { files: Array<{ path, content }>, preSkippedCount: number }.
 */
export function extractZipFromBuffer(zipBuffer, options = {}) {
  if (!Buffer.isBuffer(zipBuffer) || zipBuffer.length === 0) {
    throw createHttpError('Uploaded file is empty or invalid.', 400);
  }

  if (zipBuffer.length > config.maxUploadBytes) {
    throw createHttpError(
      `Archive exceeds maximum upload limit of ${config.maxUploadMb} MB.`,
      413
    );
  }

  const rootArchiveName = options.archiveName || 'archive.zip';
  const state = {
    files: [],
    dependencyFiles: [],
    includeDependencyFiles: Boolean(options.includeDependencyFiles),
    preSkippedCount: 0,
    totalExtractedBytes: 0,
    totalEntriesCount: 0,
  };

  extractArchiveRecursive(
    zipBuffer,
    'zip',
    {
      depth: 0,
      archiveChain: '',
      rootArchiveName,
    },
    state
  );

  return {
    files: state.files,
    dependencyFiles: state.dependencyFiles,
    preSkippedCount: state.preSkippedCount,
  };
}
