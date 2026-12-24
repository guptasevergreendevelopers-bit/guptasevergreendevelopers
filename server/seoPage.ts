import { BLOG_CATEGORIES, SITE_URL, absoluteUrl, countWords, formatBlogDate, DEFAULT_OG_IMAGE, type Post } from '../src/lib/blogUtils.js';
import type { Db } from './db/types.js';

// ---------- public data ----------

export type PublicPost = Omit<Post, 'oldSlugs' | 'views' | 'status'>;

export function toPublic(p: Post): PublicPost {
  const { oldSlugs: _o, views: _v, status: _s, ...rest } = p;
  void _o; void _v; void _s;
  return rest;
}

export const PAGE_SIZE = 9;

export async function listPublic(db: Db, q: { page?: number; category?: string; q?: string; limit?: number }, now = new Date()) {
  const page = Math.max(1, Math.floor(q.page || 1));
  const limit = Math.min(24, Math.max(1, q.limit || PAGE_SIZE));
  const category = (BLOG_CATEGORIES as readonly string[]).includes(q.category || '') ? q.category : undefined;
  const { items, total } = await db.listPosts({
    state: 'live', category, q: q.q, page, limit, nowIso: now.toISOString(), featuredFirst: page === 1 && !q.q && !category,
  });
  return { posts: items.map(toPublic), total, page, pages: Math.max(1, Math.ceil(total / limit)), category: category || '' };
}

export async function getPublic(db: Db, slug: string, now = new Date()) {
  const nowIso = now.toISOString();
  const post = await db.getPostBySlug(slug);
  if (!post || post.status !== 'published' || !post.publishedAt || post.publishedAt > nowIso) {
    const old = await db.findPostByOldSlug(slug);
    if (old && old.status === 'published' && old.publishedAt && old.publishedAt <= nowIso) return { redirectTo: old.slug as string };
    return null;
  }
  const rel = await db.listPosts({ state: 'live', category: post.category, page: 1, limit: 4, nowIso });
  return { post: toPublic(post), related: rel.items.filter((r) => r._id !== post._id).slice(0, 3).map(toPublic) };
}

// ---------- html helpers ----------

export const esc = (s: string) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** JSON that is safe inside a <script> tag. */
const jsonScript = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026').replace(/\u2028|\u2029/g, '');

const FALLBACK_TEMPLATE = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title></title></head><body><div id="root"></div></body></html>`;

let tpl: { html: string; at: number; origin: string } | null = null;

const ALLOWED_HOST = /^(www\.)?guptasevergreendevelopers\.com$|\.vercel\.app$|^localhost(:\d+)?$/;

export function originFromHost(host: string | undefined): string {
  if (host && ALLOWED_HOST.test(host)) return `${/^localhost/.test(host) ? 'http' : 'https'}://${host}`;
  return SITE_URL;
}

export async function getTemplate(origin: string, fetchImpl: typeof fetch = fetch): Promise<string> {
  if (tpl && tpl.origin === origin && Date.now() - tpl.at < 5 * 60_000) return tpl.html;
  try {
    const res = await fetchImpl(`${origin}/index.html`, { headers: { 'x-gee-template': '1' } });
    const html = await res.text();
    if (res.ok && /<div id="root"/.test(html)) {
      tpl = { html, at: Date.now(), origin };
      return html;
    }
  } catch { /* use the fallback */ }
  return tpl?.html || FALLBACK_TEMPLATE;
}

export function _resetTemplate() {
  tpl = null;
}

function setTag(html: string, re: RegExp, tag: string) {
  return re.test(html) ? html.replace(re, () => tag) : html.replace('</head>', () => `${tag}\n</head>`);
}
const setMeta = (html: string, attr: 'name' | 'property', key: string, content: string) =>
  setTag(html, new RegExp(`<meta\\s+[^>]*(?:name|property)="${key.replace(/[:]/g, '\\:')}"[^>]*>`, 'i'), `<meta ${attr}="${key}" content="${esc(content)}" />`);

export type Head = {
  title: string;
  description: string;
  canonical: string;
  image: string;
  type: 'article' | 'website';
  robots?: string;
  jsonLd?: unknown[];
  article?: { published?: string; modified?: string; section?: string; tags?: string[]; author?: string };
};

export function applyHead(template: string, h: Head): string {
  let html = template;
  html = setTag(html, /<title>[\s\S]*?<\/title>/i, `<title>${esc(h.title)}</title>`);
  html = setMeta(html, 'name', 'description', h.description);
  html = setMeta(html, 'name', 'robots', h.robots || 'index, follow, max-image-preview:large');
  html = setTag(html, /<link\s+rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(h.canonical)}" />`);
  html = setMeta(html, 'property', 'og:type', h.type);
  html = setMeta(html, 'property', 'og:title', h.title);
  html = setMeta(html, 'property', 'og:description', h.description);
  html = setMeta(html, 'property', 'og:url', h.canonical);
  html = setMeta(html, 'property', 'og:image', h.image);
  html = setMeta(html, 'property', 'twitter:title', h.title);
  html = setMeta(html, 'property', 'twitter:description', h.description);
  html = setMeta(html, 'property', 'twitter:image', h.image);
  if (h.article) {
    if (h.article.published) html = setMeta(html, 'property', 'article:published_time', h.article.published);
    if (h.article.modified) html = setMeta(html, 'property', 'article:modified_time', h.article.modified);
    if (h.article.section) html = setMeta(html, 'property', 'article:section', h.article.section);
    if (h.article.author) html = setMeta(html, 'name', 'author', h.article.author);
  }
  for (const ld of h.jsonLd || []) {
    html = html.replace('</head>', () => `<script type="application/ld+json">${jsonScript(ld)}</script>\n</head>`);
  }
  return html;
}

export function applyRoot(template: string, inner: string, data: unknown): string {
  const dataTag = `<script id="__BLOG_DATA__" type="application/json">${jsonScript(data)}</script>`;
  const re = /<div id="root">\s*<\/div>/i;
  const root = `<div id="root">${inner}</div>${dataTag}`;
  return re.test(template) ? template.replace(re, () => root) : template.replace('</body>', () => `${root}</body>`);
}

// ---------- pages ----------

const crumb = (items: [string, string][]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, url], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url })),
});

const publisher = {
  '@type': 'Organization',
  name: "Gupta's Evergreen Developers LLP",
  url: SITE_URL,
  logo: { '@type': 'ImageObject', url: `${SITE_URL}/images/ged_logo_schema.png`, width: 600, height: 600 },
};

export function renderPostPage(template: string, post: PublicPost, related: PublicPost[]): string {
  const url = `${SITE_URL}/blog/${post.slug}`;
  const title = post.metaTitle || `${post.title} | Gupta's Evergreen Developers`;
  const description = post.metaDescription || post.excerpt;
  const image = post.coverImage ? absoluteUrl(post.coverImage) : DEFAULT_OG_IMAGE;
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    headline: post.title.slice(0, 110),
    description,
    image: [image],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { '@type': 'Person', name: post.author },
    publisher,
    articleSection: post.category,
    keywords: post.tags.join(', ') || undefined,
    wordCount: countWords(post.content),
    inLanguage: 'en-IN',
  };
  const head = applyHead(template, {
    title, description, canonical: url, image, type: 'article',
    jsonLd: [ld, crumb([['Home', SITE_URL + '/'], ['Blog', `${SITE_URL}/blog`], [post.title, url]])],
    article: { published: post.publishedAt || undefined, modified: post.updatedAt, section: post.category, author: post.author },
  });
  const inner =
    `<article style="max-width:760px;margin:0 auto;padding:24px 16px;font-family:Georgia,serif">` +
    `<p><a href="/blog">Blog</a> / ${esc(post.category)}</p>` +
    `<h1>${esc(post.title)}</h1>` +
    `<p>${esc(formatBlogDate(post.publishedAt))} · ${post.readingMinutes} min read · ${esc(post.author)}</p>` +
    (post.coverImage ? `<img src="${esc(post.coverImage)}" alt="${esc(post.coverAlt || post.title)}" style="max-width:100%;height:auto" />` : '') +
    `<div>${post.content}</div></article>`;
  return applyRoot(head, inner, { kind: 'post', post, related });
}

export function renderListPage(
  template: string,
  data: { posts: PublicPost[]; total: number; page: number; pages: number; category: string },
): string {
  const url = data.page > 1 || data.category
    ? `${SITE_URL}/blog${data.category ? `?category=${encodeURIComponent(data.category)}` : ''}${data.page > 1 ? `${data.category ? '&' : '?'}page=${data.page}` : ''}`
    : `${SITE_URL}/blog`;
  // Filtered and later pages point back to the main blog page for Google.
  const canonical = `${SITE_URL}/blog`;
  const title = data.page > 1 ? `Blog - Page ${data.page} | Gupta's Evergreen Developers` : "Construction Blog | Gupta's Evergreen Developers, Dehradun";
  const description = 'Practical advice on house construction, costs, approvals and design in Dehradun and Uttarakhand, from the civil engineers at Gupta\'s Evergreen Developers.';
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Blog',
    name: "Gupta's Evergreen Developers Blog",
    url: `${SITE_URL}/blog`,
    publisher,
    blogPost: data.posts.slice(0, 10).map((p) => ({
      '@type': 'BlogPosting', headline: p.title, url: `${SITE_URL}/blog/${p.slug}`, datePublished: p.publishedAt,
    })),
  };
  void url;
  const head = applyHead(template, {
    title, description, canonical, image: DEFAULT_OG_IMAGE, type: 'website',
    robots: data.page > 1 || data.category ? 'noindex, follow' : undefined,
    jsonLd: [ld, crumb([['Home', SITE_URL + '/'], ['Blog', `${SITE_URL}/blog`]])],
  });
  const inner =
    `<main style="max-width:900px;margin:0 auto;padding:24px 16px;font-family:Georgia,serif"><h1>Construction Blog</h1><ul>` +
    data.posts.map((p) => `<li><a href="/blog/${esc(p.slug)}">${esc(p.title)}</a> - ${esc(p.excerpt)}</li>`).join('') +
    `</ul></main>`;
  return applyRoot(head, inner, { kind: 'list', ...data });
}

export function renderNotFound(template: string): string {
  const head = applyHead(template, {
    title: "Post not found | Gupta's Evergreen Developers",
    description: 'This blog post could not be found.',
    canonical: `${SITE_URL}/blog`,
    image: DEFAULT_OG_IMAGE,
    type: 'website',
    robots: 'noindex, follow',
  });
  return applyRoot(head, '', { kind: 'missing' });
}

export async function renderSitemap(db: Db, now = new Date()): Promise<string> {
  const { items } = await db.listPosts({ state: 'live', page: 1, limit: 1000, nowIso: now.toISOString() });
  const urls =
    `  <url>\n    <loc>${SITE_URL}/blog</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n` +
    items
      .map(
        (p) =>
          `  <url>\n    <loc>${SITE_URL}/blog/${esc(p.slug)}</loc>\n    <lastmod>${p.updatedAt.slice(0, 10)}</lastmod>\n` +
          (p.coverImage ? `    <image:image><image:loc>${esc(absoluteUrl(p.coverImage))}</image:loc></image:image>\n` : '') +
          `    <priority>0.6</priority>\n  </url>\n`,
      )
      .join('');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls}</urlset>\n`;
}
