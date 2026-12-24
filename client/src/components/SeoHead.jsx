import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { OG_IMAGE, OG_ALT, SITE_NAME, seoForPathname } from '../config/seo.js';

function setMetaTag(attr, key, content) {
  let tag = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function setCanonical(href) {
  let link = document.head.querySelector('link[rel="canonical"]');
  if (!href) {
    if (link) link.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

function setJsonLd(id, data) {
  let script = document.getElementById(id);
  if (!data) {
    if (script) script.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.id = id;
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(data);
}

/**
 * Keeps document head metadata, canonical URL, robots directives, Open Graph,
 * Twitter Card, and JSON-LD structured data synchronized with the active route.
 */
export default function SeoHead() {
  const { pathname } = useLocation();

  useEffect(() => {
    const meta = seoForPathname(pathname);
    document.title = meta.title;
    setMetaTag('name', 'description', meta.description);
    setMetaTag('name', 'robots', meta.robots || 'noindex, nofollow');
    setCanonical(meta.canonical);

    if (!meta.canonical) {
      document.head.querySelectorAll('meta[property^="og:"],meta[name^="twitter:"]').forEach(tag => tag.remove());
      setJsonLd('bidquiver-jsonld', null);
      return;
    }
    setMetaTag('property', 'og:site_name', SITE_NAME);
    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:title', meta.title);
    setMetaTag('property', 'og:description', meta.description);
    setMetaTag('property', 'og:url', meta.canonical);
    setMetaTag('property', 'og:image', OG_IMAGE);

    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', meta.title);
    setMetaTag('name', 'twitter:description', meta.description);
    setMetaTag('name', 'twitter:image', OG_IMAGE);

    setMetaTag('property', 'og:image:alt', OG_ALT);
    setMetaTag('property', 'og:image:width', '1200');
    setMetaTag('property', 'og:image:height', '630');
    setMetaTag('name', 'twitter:image:alt', OG_ALT);
    import('../config/schema.js').then(({ schema }) => {
      if (window.location.pathname === pathname) setJsonLd('bidquiver-jsonld', schema(meta));
    });
  }, [pathname]);

  return null;
}
