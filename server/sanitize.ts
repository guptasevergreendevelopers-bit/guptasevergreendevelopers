import sanitizeHtml from 'sanitize-html';

const isExternal = (href: string) => /^https?:\/\//i.test(href) && !/^https?:\/\/(www\.)?guptasevergreendevelopers\.com/i.test(href);

/**
 * Blog content comes from the Jodit editor in the admin panel. It is cleaned again
 * on the server before saving, so nothing like <script> or onclick= can be stored.
 */
export function cleanPostHtml(dirty: string): string {
  return sanitizeHtml(dirty, {
    allowedTags: [
      'h2', 'h3', 'h4', 'p', 'br', 'hr', 'strong', 'b', 'em', 'i', 'u', 's', 'sub', 'sup',
      'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'figure', 'figcaption',
      'table', 'thead', 'tbody', 'tr', 'th', 'td', 'code', 'pre', 'span',
    ],
    allowedAttributes: {
      a: ['href', 'title', 'target', 'rel'],
      img: ['src', 'alt', 'width', 'height', 'loading'],
      td: ['colspan', 'rowspan', 'style'],
      th: ['colspan', 'rowspan', 'style'],
      p: ['style'],
      h2: ['style'],
      h3: ['style'],
      h4: ['style'],
      span: ['style'],
    },
    allowedStyles: {
      '*': { 'text-align': [/^(left|right|center|justify)$/] },
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['http', 'https'] },
    allowProtocolRelative: false,
    transformTags: {
      h1: 'h2',
      a: (tagName, attribs) => {
        const out: Record<string, string> = { ...attribs };
        if (out.href && isExternal(out.href)) {
          out.target = '_blank';
          out.rel = 'noopener noreferrer nofollow';
        } else {
          delete out.target;
        }
        return { tagName, attribs: out };
      },
      img: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, loading: 'lazy', alt: attribs.alt || '' },
      }),
    },
    // Relative image paths (our own /api/img/... or /uploads/...) are fine; anything else must be https.
    exclusiveFilter: (frame) => {
      if (frame.tag !== 'img') return false;
      const src = frame.attribs.src || '';
      return !(src.startsWith('/uploads/') || /^\/api\/img\/[a-f0-9]{24}$/.test(src) || /^https?:\/\//i.test(src));
    },
  });
}


/**
 * If someone pastes HTML *code* into the visual editor, it is saved as escaped text
 * (<p>&lt;h2&gt;…). Detect that case and turn it back into real markup before cleaning.
 */
export function unescapePastedHtml(html: string): string {
  if (/<(h[2-4]|ul|ol|table|blockquote)[\s>]/i.test(html)) return html; // already real markup
  if (!/&lt;\/?(p|h[2-4]|ul|ol|li|table|blockquote|strong|a)[\s&]/i.test(html)) return html;
  const text = html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
  return /^\s*<(p|h[2-4]|ul|ol|table|blockquote)[\s>]/i.test(text) ? text : html;
}
