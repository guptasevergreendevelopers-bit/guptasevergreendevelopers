// JSON-file database for local development and tests. NOT used in production.
import fs from 'node:fs';
import path from 'node:path';
import type { Post } from '../../src/lib/blogUtils.js';
import type { Admin, Attempts, Db, DimType, ListQuery, PostCounts, StatsResult, VisitInput, StoredImage } from './types.js';

type Data = {
  admin: Admin | null;
  posts: Post[];
  visitors: string[]; // day|vid
  days: Record<string, { views: number; visitors: number }>;
  dims: Record<string, { type: DimType; key: string; day: string; views: number }>;
  attempts: Record<string, Attempts>;
  images: Record<string, { mime: string; b64: string; size: number; createdAt: string }>;
};

const empty = (): Data => ({ admin: null, posts: [], visitors: [], days: {}, dims: {}, attempts: {}, images: {} });

export class FileDb implements Db {
  private data: Data;
  constructor(private file: string | null) {
    this.data = empty();
    if (file && fs.existsSync(file)) {
      try {
        this.data = { ...empty(), ...JSON.parse(fs.readFileSync(file, 'utf8')) };
      } catch {
        this.data = empty();
      }
    }
  }
  private save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }

  async getAdmin() {
    return this.data.admin;
  }
  async saveAdmin(a: Admin) {
    this.data.admin = a;
    this.save();
  }

  private matchState(p: Post, state: ListQuery['state'], nowIso: string) {
    if (!state || state === 'all') return true;
    if (state === 'draft') return p.status !== 'published';
    const published = p.status === 'published' && !!p.publishedAt;
    if (!published) return false;
    const future = (p.publishedAt as string) > nowIso;
    return state === 'scheduled' ? future : !future;
  }

  async listPosts(q: ListQuery) {
    const needle = (q.q || '').trim().toLowerCase();
    let items = this.data.posts.filter(
      (p) =>
        this.matchState(p, q.state, q.nowIso) &&
        (!q.category || p.category === q.category) &&
        (!needle || p.title.toLowerCase().includes(needle) || p.excerpt.toLowerCase().includes(needle) || p.tags.some((t) => t.toLowerCase().includes(needle))),
    );
    items.sort((a, b) => {
      if (q.featuredFirst && a.featured !== b.featured) return a.featured ? -1 : 1;
      const live = q.state === 'live';
      const da = (live ? a.publishedAt : null) || a.updatedAt;
      const db = (live ? b.publishedAt : null) || b.updatedAt;
      return db.localeCompare(da);
    });
    const total = items.length;
    items = items.slice((q.page - 1) * q.limit, q.page * q.limit);
    if (!q.withContent) items = items.map((p) => ({ ...p, content: '' }));
    return { items: structuredClone(items), total };
  }
  async getPostById(id: string) {
    const p = this.data.posts.find((x) => x._id === id);
    return p ? structuredClone(p) : null;
  }
  async getPostBySlug(slug: string) {
    const p = this.data.posts.find((x) => x.slug === slug);
    return p ? structuredClone(p) : null;
  }
  async findPostByOldSlug(slug: string) {
    const p = this.data.posts.find((x) => x.oldSlugs.includes(slug));
    return p ? structuredClone(p) : null;
  }
  async slugTaken(slug: string, exceptId?: string) {
    return this.data.posts.some((p) => (p.slug === slug || p.oldSlugs.includes(slug)) && p._id !== exceptId);
  }
  async insertPost(p: Post) {
    this.data.posts.push(structuredClone(p));
    this.save();
  }
  async updatePost(id: string, p: Post) {
    const i = this.data.posts.findIndex((x) => x._id === id);
    if (i >= 0) this.data.posts[i] = structuredClone(p);
    this.save();
  }
  async deletePost(id: string) {
    const n = this.data.posts.length;
    this.data.posts = this.data.posts.filter((p) => p._id !== id);
    this.save();
    return this.data.posts.length < n;
  }
  async incPostViews(slug: string) {
    const p = this.data.posts.find((x) => x.slug === slug);
    if (p) {
      p.views += 1;
      this.save();
    }
  }
  async postCounts(nowIso: string): Promise<PostCounts> {
    const c: PostCounts = { total: this.data.posts.length, live: 0, draft: 0, scheduled: 0, views: 0 };
    for (const p of this.data.posts) {
      c.views += p.views;
      if (p.status !== 'published') c.draft++;
      else if ((p.publishedAt || '') > nowIso) c.scheduled++;
      else c.live++;
    }
    return c;
  }
  async topPosts(limit: number, nowIso: string) {
    return structuredClone(
      this.data.posts
        .filter((p) => this.matchState(p, 'live', nowIso))
        .sort((a, b) => b.views - a.views)
        .slice(0, limit)
        .map((p) => ({ ...p, content: '' })),
    );
  }

  async recordVisit(v: VisitInput) {
    const key = `${v.day}|${v.vid}`;
    const isNew = !this.data.visitors.includes(key);
    if (isNew) this.data.visitors.push(key);
    const d = (this.data.days[v.day] ||= { views: 0, visitors: 0 });
    d.views += 1;
    if (isNew) d.visitors += 1;
    const bump = (type: DimType, k: string) => {
      if (!k) return;
      const id = `${v.day}|${type}|${k}`;
      const row = (this.data.dims[id] ||= { type, key: k, day: v.day, views: 0 });
      row.views += 1;
    };
    bump('page', v.path);
    bump('ref', v.ref);
    bump('country', v.country);
    bump('device', v.device);
    this.save();
  }
  async statsBetween(fromDay: string, toDay: string): Promise<StatsResult> {
    const days = Object.entries(this.data.days)
      .filter(([d]) => d >= fromDay && d <= toDay)
      .map(([day, v]) => ({ day, ...v }))
      .sort((a, b) => a.day.localeCompare(b.day));
    const agg = new Map<string, { type: DimType; key: string; views: number }>();
    for (const r of Object.values(this.data.dims)) {
      if (r.day < fromDay || r.day > toDay) continue;
      const id = `${r.type}|${r.key}`;
      const cur = agg.get(id) || { type: r.type, key: r.key, views: 0 };
      cur.views += r.views;
      agg.set(id, cur);
    }
    return { days, dims: [...agg.values()] };
  }

  async getAttempts(key: string) {
    return this.data.attempts[key] || null;
  }
  async setAttempts(key: string, a: Attempts) {
    this.data.attempts[key] = a;
    this.save();
  }
  async clearAttempts(key: string) {
    delete this.data.attempts[key];
    this.save();
  }

  async saveImage(img: StoredImage) {
    this.data.images[img._id] = { mime: img.mime, b64: img.data.toString('base64'), size: img.size, createdAt: img.createdAt };
    this.save();
  }
  async getImage(id: string) {
    const r = this.data.images[id];
    return r ? { _id: id, mime: r.mime, data: Buffer.from(r.b64, 'base64'), size: r.size, createdAt: r.createdAt } : null;
  }
}
