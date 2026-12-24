import crypto from 'node:crypto';
import {
  BLOG_CATEGORIES,
  BLOG_LIMITS,
  excerptFrom,
  isValidSlug,
  readingMinutes,
  slugify,
  stripHtml,
  type Post,
  type PostInput,
} from '../src/lib/blogUtils.js';
import type { Db } from './db/types.js';
import { ApiError } from './http.js';
import { cleanPostHtml, unescapePastedHtml } from './sanitize.js';

const clean = (v: unknown, max: number) =>
  (typeof v === 'string' ? v : '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function cleanImageUrl(v: unknown): string {
  const s = typeof v === 'string' ? v.trim().slice(0, 500) : '';
  if (!s) return '';
  if (s.startsWith('/uploads/') || /^\/api\/img\/[a-f0-9]{24}$/.test(s) || /^https:\/\//i.test(s)) return s;
  throw new ApiError(400, 'Cover image must be an uploaded image or an https link.', 'coverImage');
}

function cleanDate(v: unknown): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new ApiError(400, 'Publish date is not valid.', 'publishedAt');
  return d.toISOString();
}

async function uniqueSlug(db: Db, base: string, exceptId?: string): Promise<string> {
  const root = base || 'post';
  let slug = root;
  for (let i = 2; await db.slugTaken(slug, exceptId); i++) {
    slug = `${root.slice(0, BLOG_LIMITS.slug - 6)}-${i}`;
    if (i > 500) throw new ApiError(409, 'Could not find a free slug.', 'slug');
  }
  return slug;
}

function fields(input: PostInput, existing?: Post) {
  const has = <K extends keyof PostInput>(k: K) => input[k] !== undefined;

  const title = has('title') ? clean(input.title, BLOG_LIMITS.title) : existing?.title ?? '';
  if (title.length < 3) throw new ApiError(400, 'Please enter a title (at least 3 characters).', 'title');

  const content = has('content') ? cleanPostHtml(unescapePastedHtml(String(input.content || '').slice(0, 400_000))) : existing?.content ?? '';
  const status = (has('status') ? input.status : existing?.status ?? 'draft') === 'published' ? 'published' : 'draft';
  if (status === 'published' && stripHtml(content).length < 50) {
    throw new ApiError(400, 'Write some content before publishing.', 'content');
  }

  let excerpt = has('excerpt') ? clean(input.excerpt, BLOG_LIMITS.excerpt) : existing?.excerpt ?? '';
  if (!excerpt) excerpt = excerptFrom(content, 155);

  const category = has('category')
    ? (BLOG_CATEGORIES as readonly string[]).includes(String(input.category))
      ? String(input.category)
      : BLOG_CATEGORIES[0]
    : existing?.category ?? BLOG_CATEGORIES[0];

  const tagsIn = has('tags') ? (Array.isArray(input.tags) ? input.tags : []) : existing?.tags ?? [];
  const tags = [...new Set(tagsIn.map((t) => clean(t, BLOG_LIMITS.tag)).filter(Boolean))].slice(0, BLOG_LIMITS.tags);

  return {
    title,
    content,
    status: status as Post['status'],
    excerpt,
    category,
    tags,
    author: (has('author') ? clean(input.author, BLOG_LIMITS.author) : existing?.author ?? '') || "Gupta's Evergreen Team",
    coverImage: has('coverImage') ? cleanImageUrl(input.coverImage) : existing?.coverImage ?? '',
    coverAlt: has('coverAlt') ? clean(input.coverAlt, BLOG_LIMITS.coverAlt) : existing?.coverAlt ?? '',
    featured: has('featured') ? !!input.featured : existing?.featured ?? false,
    metaTitle: has('metaTitle') ? clean(input.metaTitle, BLOG_LIMITS.metaTitle) : existing?.metaTitle ?? '',
    metaDescription: has('metaDescription')
      ? clean(input.metaDescription, BLOG_LIMITS.metaDescription)
      : existing?.metaDescription ?? '',
    publishedAtIn: cleanDate(input.publishedAt),
  };
}

export async function createPost(db: Db, input: PostInput): Promise<Post> {
  const f = fields(input);
  const slugWanted = input.slug ? slugify(String(input.slug)) : slugify(f.title);
  const slug = await uniqueSlug(db, slugWanted);
  const now = new Date().toISOString();
  let publishedAt = f.publishedAtIn ?? null;
  if (f.status === 'published' && !publishedAt) publishedAt = now;
  const { publishedAtIn: _ignored, ...rest } = f;
  void _ignored;
  const post: Post = {
    _id: crypto.randomUUID(),
    ...rest,
    slug,
    oldSlugs: [],
    publishedAt,
    createdAt: now,
    updatedAt: now,
    readingMinutes: readingMinutes(f.content),
    views: 0,
  };
  await db.insertPost(post);
  return post;
}

export async function updatePost(db: Db, id: string, input: PostInput): Promise<Post> {
  const existing = await db.getPostById(id);
  if (!existing) throw new ApiError(404, 'Post not found.');
  const f = fields(input, existing);

  let slug = existing.slug;
  let oldSlugs = existing.oldSlugs;
  if (input.slug !== undefined) {
    const wanted = slugify(String(input.slug)) || slugify(f.title) || existing.slug;
    if (!isValidSlug(wanted)) throw new ApiError(400, 'Slug is not valid.', 'slug');
    if (wanted !== existing.slug) {
      if (await db.slugTaken(wanted, existing._id)) throw new ApiError(409, 'This slug is already used by another post.', 'slug');
      // Keep the old address working: it will redirect to the new one.
      oldSlugs = [...new Set([...existing.oldSlugs.filter((s) => s !== wanted), existing.slug])].slice(-20);
      slug = wanted;
    }
  }

  const now = new Date().toISOString();
  let publishedAt = f.publishedAtIn === undefined ? existing.publishedAt : f.publishedAtIn;
  if (f.status === 'published' && !publishedAt) publishedAt = now;
  const { publishedAtIn: _ignored, ...rest } = f;
  void _ignored;
  const post: Post = {
    ...existing,
    ...rest,
    slug,
    oldSlugs,
    publishedAt,
    updatedAt: now,
    readingMinutes: readingMinutes(f.content),
  };
  await db.updatePost(id, post);
  return post;
}
