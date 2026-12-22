import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OG_IMAGE, PUBLIC_ROUTES_SEO, SITE_NAME, SITE_URL } from '../src/config/seo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const templatePath = path.join(distDir, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error('prerender-seo: dist/index.html not found. Run vite build first.');
  process.exit(1);
}

const template = fs.readFileSync(templatePath, 'utf8');

function escapeAttr(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function buildRouteHead(route) {
  const canonical = `${SITE_URL}${route.path === '/' ? '/' : route.path}`;
  const jsonLd =
    route.path === '/'
      ? {
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: SITE_NAME,
          applicationCategory: 'BusinessApplication',
          operatingSystem: 'Web, Android',
          url: SITE_URL,
          image: OG_IMAGE,
          description: route.description,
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
        }
      : {
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: route.title,
          description: route.description,
          url: canonical,
          isPartOf: {
            '@type': 'WebSite',
            name: SITE_NAME,
            url: SITE_URL,
          },
        };

  return [
    `<title>${escapeAttr(route.title)}</title>`,
    `<meta name="description" content="${escapeAttr(route.description)}" />`,
    `<meta name="robots" content="index, follow" />`,
    `<link rel="canonical" href="${escapeAttr(canonical)}" />`,
    `<meta property="og:site_name" content="${escapeAttr(SITE_NAME)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${escapeAttr(route.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(route.description)}" />`,
    `<meta property="og:url" content="${escapeAttr(canonical)}" />`,
    `<meta property="og:image" content="${escapeAttr(OG_IMAGE)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(route.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(route.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(OG_IMAGE)}" />`,
    `<script id="bidquiver-jsonld" type="application/ld+json">${JSON.stringify(jsonLd)}</script>`,
  ].join('\n    ');
}

function injectHead(html, route) {
  let out = html;
  // Remove existing replaceable SEO tags from the base template before injecting route-specific ones
  out = out.replace(/<title>[\s\S]*?<\/title>/i, '');
  out = out.replace(/<meta\s+name="description"[^>]*>/gi, '');
  out = out.replace(/<meta\s+name="robots"[^>]*>/gi, '');
  out = out.replace(/<link\s+rel="canonical"[^>]*>/gi, '');
  out = out.replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, '');
  out = out.replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, '');
  out = out.replace(/<script\s+id="bidquiver-jsonld"[\s\S]*?<\/script>/gi, '');
  return out.replace('</head>', `    ${buildRouteHead(route)}\n  </head>`);
}

for (const route of PUBLIC_ROUTES_SEO) {
  const html = injectHead(template, route);
  if (route.path === '/') {
    fs.writeFileSync(templatePath, html, 'utf8');
    console.log(`prerender-seo: updated dist/index.html (${route.path})`);
  } else {
    const dir = path.join(distDir, route.path.replace(/^\/+/, ''));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
    console.log(`prerender-seo: wrote dist${route.path}/index.html`);
  }
}
