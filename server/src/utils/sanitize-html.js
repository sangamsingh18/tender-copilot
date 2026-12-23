const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'h2',
  'h3',
  'ul',
  'ol',
  'li',
  'a',
  'blockquote',
  'code',
  'pre',
  'span',
  'div',
]);

const DANGEROUS_BLOCK =
  /<(script|style|iframe|object|embed|svg|math|template|noscript|form|textarea|select|option|meta|link|base)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const DANGEROUS_VOID =
  /<(script|style|iframe|object|embed|svg|math|template|noscript|form|meta|link|base)\b[^>]*\/?>/gi;

/**
 * Strict allowlist sanitiser for personal note rich text.
 * Unknown tags are dropped (text content is kept), all attributes are removed
 * except a validated http(s)/mailto href on anchors.
 */
export function sanitizeNoteHtml(input) {
  let html = String(input ?? '').slice(0, 200_000);
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  html = html.replace(DANGEROUS_BLOCK, '');
  html = html.replace(DANGEROUS_VOID, '');
  html = html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g, (match, rawTag, rawAttrs) => {
    const tag = rawTag.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) return '';
    if (match.startsWith('</')) return `</${tag}>`;
    if (tag === 'br') return '<br>';
    if (tag === 'a') {
      const hrefMatch = rawAttrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const href = String(hrefMatch ? hrefMatch[1] ?? hrefMatch[2] ?? '' : '')
        .trim()
        .replace(/["'<>`\s]/g, '')
        .slice(0, 500);
      if (!/^(https?:\/\/|mailto:)/i.test(href)) return '<a>';
      return `<a href="${href}" target="_blank" rel="noopener noreferrer nofollow">`;
    }
    return `<${tag}>`;
  });
  return html.trim();
}

export function htmlToText(input) {
  return String(input ?? '')
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6])[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&#x27;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
