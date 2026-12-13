/**
 * Computes Shannon entropy (bits per character) for a string.
 */
export function shannonEntropy(str) {
  if (!str || str.length === 0) return 0;
  const freq = new Map();
  for (const ch of str) {
    freq.set(ch, (freq.get(ch) || 0) + 1);
  }
  let entropy = 0;
  const len = str.length;
  for (const count of freq.values()) {
    const p = count / len;
    entropy -= p * Math.log2(p);
  }
  return entropy;
}

const HEX_RE = /^[0-9a-fA-F]+$/;
const BASE64_CHARSET_RE = /^[A-Za-z0-9+/=_-]+$/;
const SENSITIVE_VAR_RE = /(key|secret|token|password|passwd|pwd|auth|credential|api)/i;
const ASSIGNED_VAR_RE = /([A-Za-z_][A-Za-z0-9_]*)\s*[:=]\s*['"`]?\s*$/;
const NON_SECRET_NAME_RE =
  /(?:chars?|charset|character_?set|characters|alphabet|letters|digits|alphanumeric|glyphs|vocab|vocabulary|symbols|pool)/i;

/**
 * Returns true when a string is composed mostly of sequential character runs
 * (e.g. A-Z, a-z, 0-9, CAPTCHA alphabets omitting ambiguous characters, or reversed runs).
 */
export function isMostlySequential(value) {
  if (!value || value.length < 6) return false;
  let ascSteps = 0;
  let descSteps = 0;
  const transitions = value.length - 1;

  for (let i = 1; i < value.length; i += 1) {
    const diff = value.charCodeAt(i) - value.charCodeAt(i - 1);
    if (diff >= 1 && diff <= 3) {
      ascSteps += 1;
    } else if (diff >= -3 && diff <= -1) {
      descSteps += 1;
    }
  }

  return Math.max(ascSteps, descSteps) / transitions >= 0.55;
}

/**
 * Returns true if the variable/property name before the literal indicates a
 * character set, alphabet, or non-secret dictionary (e.g. chars, charset, alphabet, letters).
 */
export function isNonSecretVarContext(contextText = '') {
  const match = String(contextText).match(ASSIGNED_VAR_RE);
  if (!match) return false;
  const varName = match[1];
  if (SENSITIVE_VAR_RE.test(varName)) return false;
  return NON_SECRET_NAME_RE.test(varName);
}

/**
 * Checks if a candidate string qualifies as a high-entropy secret.
 * - Minimum length 20
 * - Skips mostly sequential runs (e.g. alphabets / CAPTCHA charsets)
 * - Base64-like charset with entropy > 4.5, OR hex charset with entropy > 3.5
 * - Returns { isHighEntropy, charset, entropy } or null
 */
export function evaluateEntropy(value) {
  if (!value || value.length < 20) return null;
  // Ignore values containing spaces or obvious URLs/file paths
  if (/\s/.test(value) || value.startsWith('http://') || value.startsWith('https://')) {
    return null;
  }
  if (isMostlySequential(value)) {
    return null;
  }

  const entropy = shannonEntropy(value);

  if (HEX_RE.test(value)) {
    if (entropy > 3.5) {
      return { isHighEntropy: true, charset: 'hex', entropy };
    }
    return null;
  }

  if (BASE64_CHARSET_RE.test(value)) {
    if (entropy > 4.5) {
      return { isHighEntropy: true, charset: 'base64', entropy };
    }
  }

  return null;
}

/**
 * Determines whether a variable name / key context suggests a credential.
 */
export function isSensitiveContext(contextText = '') {
  return SENSITIVE_VAR_RE.test(contextText);
}
