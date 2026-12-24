import { SITE_URL, SITE_NAME, OG_IMAGE } from './seo.js';
import { FAQ_CATEGORIES } from '../data/faq.js';

export function schema(meta) {
  if (!meta.canonical) return null;
  const home = SITE_URL + '/';
  const org = home + '#organization';
  const website = home + '#website';
  /** @type {Array<{ '@type': string, '@id': string, name: string, url: string, [key: string]: unknown }>} */
  const graph = [
    { '@type': 'Organization', '@id': org, name: SITE_NAME, url: home, logo: home + 'brand/BidQuiver_logo_v1.png' },
    { '@type': 'WebSite', '@id': website, url: home, name: SITE_NAME, publisher: { '@id': org } },
  ];
  const page = { '@type': 'WebPage', name: meta.title, description: meta.description, url: meta.canonical,
    isPartOf: { '@id': website } };
  if (meta.path === '/') {
    graph.push({ '@type': 'SoftwareApplication', '@id': home + '#software', name: SITE_NAME,
      operatingSystem: 'Web, Android', applicationCategory: 'BusinessApplication', url: home,
      description: meta.description, image: OG_IMAGE, publisher: { '@id': org } });
    page.mainEntity = { '@id': home + '#software' };
  } else {
    page.breadcrumb = { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: home },
      { '@type': 'ListItem', position: 2, name: meta.label, item: meta.canonical },
    ] };
  }
  if (meta.path === '/faq') {
    page['@type'] = 'FAQPage';
    page.mainEntity = FAQ_CATEGORIES.flatMap(category => category.items.map(({ q, a }) => ({
      '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a },
    })));
  }
  return { '@context': 'https://schema.org', '@graph': [...graph, page] };
}
