import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PUBLIC_ROUTES_SEO, SITE_URL, seoForPathname } from '../src/config/seo.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, '..');
const distDir = path.join(clientDir, 'dist');
const publicDir = path.join(clientDir, 'public');

test('SEO config marks all public routes indexable and private routes noindex', () => {
  const seenTitles = new Set();
  const seenDescriptions = new Set();

  for (const route of PUBLIC_ROUTES_SEO) {
    const meta = seoForPathname(route.path);
    assert.equal(meta.robots, 'index, follow');
    assert.equal(meta.canonical, `${SITE_URL}${route.path === '/' ? '/' : route.path}`);
    assert.ok(meta.title.includes('BidQuiver'));
    assert.ok(!seenTitles.has(meta.title), `Duplicate title: ${meta.title}`);
    assert.ok(!seenDescriptions.has(meta.description), `Duplicate description: ${meta.description}`);
    seenTitles.add(meta.title);
    seenDescriptions.add(meta.description);
  }

  for (const privatePath of ['/dashboard', '/tenders', '/tenders/123', '/bids', '/documents', '/admin', '/admin/users', '/login', '/register']) {
    const meta = seoForPathname(privatePath);
    assert.equal(meta.robots, 'noindex, nofollow', `${privatePath} must not be indexed`);
  }
});

test('Official BidQuiver brand assets exist and are valid', () => {
  for (const rel of [
    'brand/BidQuiver_logo_v1.svg',
    'brand/BidQuiver_logo_v1.png',
    'brand/bidquiver-logo-dark.svg',
    'brand/bidquiver-mark.svg',
    'brand/bidquiver-mark-dark.svg',
    'favicon.svg',
    'favicon-32x32.png',
    'apple-touch-icon.png',
    'icon-192.png',
    'icon-512.png',
    'og-image.png',
    'robots.txt',
    'bidquiver-share.png',
    'site.webmanifest',
  ]) {
    const full = path.join(publicDir, rel);
    assert.ok(fs.existsSync(full), `Missing asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 0, `Empty asset: ${rel}`);
  }
});

test('Prerendered public marketing pages contain route-specific SEO metadata', () => {
  for (const route of PUBLIC_ROUTES_SEO) {
    const htmlPath =
      route.path === '/'
        ? path.join(distDir, 'index.html')
        : path.join(distDir, route.path.slice(1) + '.html');
    assert.ok(fs.existsSync(htmlPath), `Missing prerendered HTML for ${route.path}`);
    const html = fs.readFileSync(htmlPath, 'utf8');
    assert.equal(html.match(/<h1\b/g)?.length, 1, route.path);
    assert.equal(html.match(/<title>/g)?.length, 1);
    assert.equal(html.match(/name="description"/g)?.length, 1);
    assert.equal(html.match(/rel="canonical"/g)?.length, 1);
    assert.ok(html.includes('content="index, follow"'));
    assert.ok(!/<img\b(?![^>]*\balt=)/.test(html));
    const graph = JSON.parse(html.match(/type="application\/ld\+json">(.*?)<\/script>/)[1])['@graph'];
    const types = graph.map(item => item['@type']);
    assert.ok(types.includes('Organization') && types.includes('WebSite'));
    if (route.path === '/') assert.ok(types.includes('SoftwareApplication'));
    else assert.equal(graph.at(-1).breadcrumb['@type'], 'BreadcrumbList');
    if (route.path === '/faq') {
      assert.ok(types.includes('FAQPage'));
      assert.equal(graph.at(-1).mainEntity.length, html.match(/<details\b/g).length);
    }
    const canonical = `${SITE_URL}${route.path === '/' ? '/' : route.path}`;
    assert.ok(html.includes(route.title.replaceAll('&', '&amp;')), `Missing title in ${htmlPath}`);
    assert.ok(html.includes(`rel="canonical" href="${canonical}"`), `Missing canonical in ${htmlPath}`);
    assert.ok(html.includes('property="og:image"'), `Missing og:image in ${htmlPath}`);
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'), `Missing twitter:card in ${htmlPath}`);
    assert.ok(html.includes('application/ld+json'), `Missing JSON-LD in ${htmlPath}`);
  }
});

test('robots.txt protects private routes and references sitemap.xml', () => {
  const robots = fs.readFileSync(path.join(publicDir, 'robots.txt'), 'utf8');
  assert.ok(robots.includes('Disallow: /dashboard'));
  assert.ok(robots.includes('Disallow: /admin'));
  assert.ok(robots.includes(`Sitemap: ${SITE_URL}/sitemap.xml`));
});

test('Built sitemap exactly matches canonical public pages', () => {
  const xml = fs.readFileSync(path.join(distDir, 'sitemap.xml'), 'utf8');
  assert.deepEqual([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]),
    PUBLIC_ROUTES_SEO.map(route => SITE_URL + route.path));
});

test('Workspace, authentication and error HTML exclude public metadata', () => {
  for (const file of ['workspace', 'login', 'register', 'forgot-password', 'health', '404', 'metrics', 'webview-update']) {
    const html = fs.readFileSync(path.join(distDir, file + '.html'), 'utf8');
    assert.match(html, /content="noindex, nofollow"/);
    assert.doesNotMatch(html, /rel="canonical"|application\/ld\+json/);
  }
});
