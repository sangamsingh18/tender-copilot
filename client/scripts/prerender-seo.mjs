import { createServer, loadEnv } from 'vite';
import { schema } from '../src/config/schema.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { OG_IMAGE, OG_ALT, seoForPathname, AUTH_ROUTE_META, PUBLIC_ROUTES_SEO, SITE_NAME, SITE_URL } from '../src/config/seo.js';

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

const env = loadEnv('production', process.cwd());
const manifest = JSON.parse(fs.readFileSync(path.join(distDir, '.vite/manifest.json'), 'utf8'));
const verification = env.VITE_GOOGLE_SITE_VERIFICATION;
const output = (name, data) => fs.writeFileSync(path.join(distDir, name), data);
const shell = template.replace(/<title>.*?<\/title>|<meta name="robots"[^>]*>/g, '');
function html(meta, body = '') {
  const title = escapeAttr(meta.title);
  const description = escapeAttr(meta.description);
  const head = [
    '<title>' + title + '</title>',
    '<meta name="description" content="' + description + '">',
    '<meta name="robots" content="' + meta.robots + '">',
  ];
  if (meta.canonical) {
    if (meta.path === '/') {
      const landing = manifest['src/pages/marketing/LandingPage.jsx'];
      const preload = new Set();
      function include(chunk) {
        if (!chunk || preload.has(chunk.file)) return;
        preload.add(chunk.file);
        chunk.imports?.forEach(key => include(manifest[key]));
      }
      include(landing);
      for (const file of preload) {
        if (!shell.includes('"/' + file + '"')) head.push('<link rel="modulepreload" crossorigin href="/' + file + '">');
      }
    }
    head.push('<link rel="canonical" href="' + meta.canonical + '">');
    if (verification) head.push('<meta name="google-site-verification" content="' + escapeAttr(verification) + '">');
    const fields = { title, description, image: OG_IMAGE, 'image:alt': OG_ALT };
    const og = { ...fields, site_name: SITE_NAME, type: 'website', url: meta.canonical, 'image:width': 1200, 'image:height': 630 };
    for (const [key, value] of Object.entries(og)) head.push('<meta property="og:' + key + '" content="' + value + '">');
    for (const [key, value] of Object.entries({ ...fields, card: 'summary_large_image' })) {
      head.push('<meta name="twitter:' + key + '" content="' + value + '">');
    }
    head.push('<script id="bidquiver-jsonld" type="application/ld+json">' + JSON.stringify(schema(meta)).replaceAll('<', '\\u003c') + '</script>');
  }
  return shell.replace('</head>', () => head.join('\n    ') + '</head>')
    .replace('<div id="root"></div>', () => '<div id="root">' + body + '</div>');
}

const vite = await createServer({ mode: 'production', server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom' });
try {
  const { render } = await vite.ssrLoadModule('/scripts/render.jsx');
  for (const route of PUBLIC_ROUTES_SEO) {
    const name = route.path.slice(1) || 'index';
    output(name + '.html', html(seoForPathname(route.path), render(route.path)));
  }
  output('404.html', html({ ...seoForPathname('/404'), title: 'Page not found | BidQuiver' }, render('/404')));
  output('workspace.html', html(seoForPathname('/dashboard')));
  for (const [route, meta] of Object.entries(AUTH_ROUTE_META)) output(route.slice(1) + '.html', html(meta));
  output('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    PUBLIC_ROUTES_SEO.map(route => '  <url><loc>' + SITE_URL + route.path + '</loc></url>').join('\n') + '\n</urlset>\n');
} finally {
  await vite.close();
}
