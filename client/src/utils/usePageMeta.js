import { useEffect } from 'react';

const SITE_NAME = 'LeakLens';
const DEFAULT_ORIGIN = import.meta.env.VITE_SITE_URL || '';

function setMetaTag(attrName, attrValue, content) {
  if (typeof document === 'undefined' || !content) return;
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonicalLink(url) {
  if (typeof document === 'undefined' || !url) return;
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

/**
 * Updates document title, meta description, canonical URL, Open Graph,
 * Twitter Card, and robots directives per route.
 */
export function usePageMeta({ title, description, path = '/', noIndex = false }) {
  useEffect(() => {
    const fullTitle = title.includes(SITE_NAME) ? title : `${title} | ${SITE_NAME}`;
    document.title = fullTitle;

    const baseOrigin =
      DEFAULT_ORIGIN || (typeof window !== 'undefined' ? window.location.origin : '');
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const canonicalUrl = baseOrigin ? `${baseOrigin.replace(/\/+$/, '')}${normalizedPath}` : '';

    if (description) {
      setMetaTag('name', 'description', description);
      setMetaTag('property', 'og:description', description);
      setMetaTag('name', 'twitter:description', description);
    }

    setMetaTag('property', 'og:title', fullTitle);
    setMetaTag('name', 'twitter:title', fullTitle);
    if (canonicalUrl) {
      setMetaTag('property', 'og:url', canonicalUrl);
      setCanonicalLink(canonicalUrl);
    }

    setMetaTag('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
  }, [title, description, path, noIndex]);
}
