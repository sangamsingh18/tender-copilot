import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { OG_IMAGE, SITE_NAME, SITE_URL, seoForPathname } from '../config/seo.js';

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

    const isPublic = Boolean(meta.canonical) && meta.robots === 'index, follow';
    setMetaTag('property', 'og:site_name', SITE_NAME);
    setMetaTag('property', 'og:type', 'website');
    setMetaTag('property', 'og:title', meta.title);
    setMetaTag('property', 'og:description', meta.description);
    setMetaTag('property', 'og:url', meta.canonical || SITE_URL);
    setMetaTag('property', 'og:image', OG_IMAGE);

    setMetaTag('name', 'twitter:card', 'summary_large_image');
    setMetaTag('name', 'twitter:title', meta.title);
    setMetaTag('name', 'twitter:description', meta.description);
    setMetaTag('name', 'twitter:image', OG_IMAGE);

    if (isPublic && pathname === '/') {
      setJsonLd('bidquiver-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'SoftwareApplication',
        name: SITE_NAME,
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web, Android',
        url: SITE_URL,
        image: OG_IMAGE,
        description: meta.description,
        featureList: [
          'AI-powered tender document analysis',
          'PDF and DOCX processing with scanned-page detection',
          'Requirement extraction with page-level provenance',
          'Evidence-grounded RAG tender chat with citations',
          'Weighted compliance matrix and eligibility scoring',
          'Contractual and delivery risk assessment',
          'Evidence-grounded 16-section bid generation',
          'Decimal-safe financial proposal builder',
          'Approval-locked version history and PDF/DOCX/JSON export',
        ],
      });
    } else if (isPublic) {
      setJsonLd('bidquiver-jsonld', {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: meta.title,
        description: meta.description,
        url: meta.canonical,
        isPartOf: {
          '@type': 'WebSite',
          name: SITE_NAME,
          url: SITE_URL,
        },
      });
    } else {
      setJsonLd('bidquiver-jsonld', null);
    }
  }, [pathname]);

  return null;
}
