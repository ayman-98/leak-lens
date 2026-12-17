import { describe, expect, it } from 'vitest';
import { buildLoginRedirectUrl, getSafeNextPath } from '../../client/src/utils/safeRedirect.js';

describe('Safe Redirect Allow-List', () => {
  it('allows only internal routes from the allow-list', () => {
    for (const route of ['/', '/scan', '/history', '/admin', '/rules', '/about']) {
      expect(getSafeNextPath(route)).toBe(route);
    }
  });

  it('rejects external URLs, protocol-relative URLs, /results/:id, and unknown routes', () => {
    expect(getSafeNextPath('https://example.org/phish')).toBe('/');
    expect(getSafeNextPath('http://localhost:3000/scan')).toBe('/');
    expect(getSafeNextPath('//example.org/scan')).toBe('/');
    expect(getSafeNextPath('/results/12345')).toBe('/');
    expect(getSafeNextPath('/unknown/path')).toBe('/');
    expect(getSafeNextPath('')).toBe('/');
    expect(getSafeNextPath(null)).toBe('/');
  });

  it('builds safe login redirect URLs preserving ?next= for allowed routes only', () => {
    expect(buildLoginRedirectUrl('/scan')).toBe('/login?next=%2Fscan');
    expect(buildLoginRedirectUrl('/admin')).toBe('/login?next=%2Fadmin');
    expect(buildLoginRedirectUrl('/history')).toBe('/login?next=%2Fhistory');
    expect(buildLoginRedirectUrl('/')).toBe('/login');
    expect(buildLoginRedirectUrl('/results/abc-123')).toBe('/login');
  });
});
