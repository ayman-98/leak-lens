import { useEffect } from 'react';
import { SITE_URL } from '../config.js';

const SITE_NAME = 'LeakLens';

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

    const baseOrigin = (
      SITE_URL || (typeof window !== 'undefined' ? window.location.origin : '')
    ).replace(/\/+$/, '');
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const canonicalUrl = baseOrigin ? `${baseOrigin}${normalizedPath}` : '';
    const ogImageUrl = baseOrigin ? `${baseOrigin}/og-image.png` : '';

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
    if (ogImageUrl) {
      setMetaTag('property', 'og:image', ogImageUrl);
      setMetaTag('name', 'twitter:image', ogImageUrl);
    }

    setMetaTag('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');
  }, [title, description, path, noIndex]);
}
