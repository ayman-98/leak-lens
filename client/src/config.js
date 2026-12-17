// Public website access policy:
// Landing and informational pages are public; scanning, history, and admin require authentication.
export const REQUIRE_LOGIN = false;

export const DEFAULT_SITE_URL = 'https://leak-lens-gold.vercel.app';

export const SITE_URL = String(import.meta.env.VITE_SITE_URL || DEFAULT_SITE_URL)
  .trim()
  .replace(/\/+$/, '');
