// Shared by the website, the admin panel and the server.

export const BLOG_CATEGORIES = [
  'Construction Tips',
  'Cost & Budget',
  'Approvals & Legal',
  'Design & Planning',
  'Materials',
  'Project Stories',
] as const;

export type BlogCategory = (typeof BLOG_CATEGORIES)[number];

export const BLOG_LIMITS = {
  title: 120,
  slug: 90,
  excerpt: 300,
  metaTitle: 70,
  metaDescription: 170,
  coverAlt: 125,
  author: 60,
  tag: 30,
  tags: 8,
} as const;

/** Words per minute used for the reading time. */
export const WORDS_PER_MINUTE = 200;

export function slugify(text: string): string {
  return text
    .toString()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, BLOG_LIMITS.slug)
    .replace(/-+$/g, '');
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= BLOG_LIMITS.slug;
}

export function stripHtml(html: string): string {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function countWords(html: string): number {
  const t = stripHtml(html);
  return t ? t.split(' ').length : 0;
}

export function readingMinutes(html: string): number {
  return Math.max(1, Math.ceil(countWords(html) / WORDS_PER_MINUTE));
}

/** First ~155 characters of the text, cut at a word boundary. */
export function excerptFrom(html: string, max = 155): string {
  const t = stripHtml(html);
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  return cut.slice(0, cut.lastIndexOf(' ') > 80 ? cut.lastIndexOf(' ') : max).trim() + '...';
}

export function formatBlogDate(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(d);
}

export const SITE_URL = 'https://guptasevergreendevelopers.com';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/images/ged_og.jpg`;

export function absoluteUrl(pathOrUrl: string): string {
  if (!pathOrUrl) return DEFAULT_OG_IMAGE;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${SITE_URL}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

// ---- Types shared with the API ----

export type PostStatus = 'draft' | 'published';

export interface Post {
  _id: string;
  title: string;
  slug: string;
  oldSlugs: string[];
  excerpt: string;
  content: string; // sanitised HTML
  coverImage: string;
  coverAlt: string;
  category: string;
  tags: string[];
  author: string;
  status: PostStatus;
  publishedAt: string | null; // ISO. Published + future date = scheduled
  createdAt: string;
  updatedAt: string;
  readingMinutes: number;
  views: number;
  featured: boolean;
  metaTitle: string;
  metaDescription: string;
}

/** Fields the admin form sends. */
export type PostInput = Partial<
  Pick<
    Post,
    | 'title'
    | 'slug'
    | 'excerpt'
    | 'content'
    | 'coverImage'
    | 'coverAlt'
    | 'category'
    | 'tags'
    | 'author'
    | 'status'
    | 'publishedAt'
    | 'featured'
    | 'metaTitle'
    | 'metaDescription'
  >
>;

export function postState(p: Pick<Post, 'status' | 'publishedAt'>, now = new Date()): 'draft' | 'scheduled' | 'live' {
  if (p.status !== 'published') return 'draft';
  if (p.publishedAt && new Date(p.publishedAt).getTime() > now.getTime()) return 'scheduled';
  return 'live';
}
