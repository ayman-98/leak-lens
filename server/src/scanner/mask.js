/**
 * Masks a raw secret value so it is never stored, logged, or returned.
 * Keeps up to the first 4 and last 4 characters, replacing the middle with '*'.
 */
export function maskToken(secret) {
  if (!secret || typeof secret !== 'string') return '****';
  const len = secret.length;
  if (len <= 4) {
    return '*'.repeat(Math.max(len, 4));
  }
  if (len <= 8) {
    const visible = len <= 5 ? 1 : 2;
    return `${secret.slice(0, visible)}${'*'.repeat(len - visible * 2)}${secret.slice(-visible)}`;
  }
  const starCount = Math.min(len - 8, 24);
  return `${secret.slice(0, 4)}${'*'.repeat(starCount)}${secret.slice(-4)}`;
}

/**
 * Masks a matched secret according to its rule type.
 * For URLs with credentials (database URLs, basic auth URLs), masks only the password portion.
 */
export function maskSecret(rawMatch, ruleId = '') {
  if (!rawMatch) return '****';

  if (ruleId === 'committed-env-file') {
    return rawMatch;
  }

  if (ruleId === 'database-url' || ruleId === 'basic-auth-url') {
    const urlMatch = rawMatch.match(/^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^:\s/]+:)([^@\s]+)(@.*)$/);
    if (urlMatch) {
      const [, prefix, password, suffix] = urlMatch;
      return `${prefix}${maskToken(password)}${suffix}`;
    }
  }

  if (ruleId === 'private-key-block' || rawMatch.includes('\n')) {
    const firstLine = rawMatch.split(/\r?\n/)[0].trim();
    if (firstLine.startsWith('-----BEGIN')) {
      return `${firstLine} [MASKED]`;
    }
    return maskToken(rawMatch.replace(/\s+/g, ' ').trim());
  }

  return maskToken(rawMatch);
}

/**
 * Produces a 160-character trimmed line preview with the raw secret replaced by its masked form.
 */
export function buildMaskedPreview(lineText, rawMatch, maskedValue) {
  if (!lineText) return maskedValue || '';

  let sanitized = lineText;
  if (rawMatch && !rawMatch.includes('\n')) {
    sanitized = sanitized.split(rawMatch).join(maskedValue);
  } else if (rawMatch && rawMatch.includes('\n')) {
    const firstLine = rawMatch.split(/\r?\n/)[0];
    if (firstLine) {
      sanitized = sanitized.split(firstLine).join(maskedValue);
    }
  }

  sanitized = sanitized.trim();
  const maxLen = 160;
  if (sanitized.length <= maxLen) {
    return sanitized;
  }

  const idx = sanitized.indexOf(maskedValue);
  if (idx === -1) {
    return `${sanitized.slice(0, maxLen - 3)}...`;
  }

  const contextPad = Math.max(0, Math.floor((maxLen - maskedValue.length) / 2));
  let start = Math.max(0, idx - contextPad);
  let end = start + maxLen;
  if (end > sanitized.length) {
    end = sanitized.length;
    start = Math.max(0, end - maxLen);
  }

  let slice = sanitized.slice(start, end);
  if (start > 0) slice = `...${slice.slice(3)}`;
  if (end < sanitized.length) slice = `${slice.slice(0, -3)}...`;
  return slice;
}
