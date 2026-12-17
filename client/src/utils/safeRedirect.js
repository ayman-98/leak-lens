const ALLOWED_NEXT_ROUTES = new Set([
  '/',
  '/scan',
  '/history',
  '/admin',
  '/rules',
  '/about',
]);

/**
 * Validates a `next` redirect path strictly against an internal allow-list.
 * Blocks external URLs, protocol-relative URLs (//evil.com), and /results/<id>.
 * Falls back to '/' for any unrecognized or disallowed value.
 */
export function getSafeNextPath(rawNext) {
  if (typeof rawNext !== 'string') return '/';
  const trimmed = rawNext.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return '/';

  // Strip query/hash only to validate pathname against exact allow-list
  const cleanPath = trimmed.split(/[?#]/)[0];
  if (!ALLOWED_NEXT_ROUTES.has(cleanPath)) {
    return '/';
  }
  return cleanPath;
}

export function buildLoginRedirectUrl(rawNext) {
  const safe = getSafeNextPath(rawNext);
  return safe === '/' ? '/login' : `/login?next=${encodeURIComponent(safe)}`;
}
