import type { AnyBulkWriteOperation } from 'mongodb';
import { Binary, MongoClient, type Collection, type Db as MongoDbHandle } from 'mongodb';
import type { Post } from '../../src/lib/blogUtils.js';
import type { Admin, Attempts, Db, DimType, StoredImage, ListQuery, PostCounts, StatsResult, VisitInput } from './types.js';

type StatDoc = { _id: string; type: 'day' | DimType; day: string; key?: string; views: number; visitors?: number };
type VisitorDoc = { _id: string; createdAt: Date };
type AttemptDoc = Attempts & { _id: string };
type ImageDoc = { _id: string; mime: string; data: Binary; size: number; createdAt: string };

const g = globalThis as unknown as { __geeMongo?: Promise<MongoClient> };

function client(uri: string): Promise<MongoClient> {
  // Re-used between invocations of the same serverless instance.
  if (!g.__geeMongo) {
    const c = new MongoClient(uri, { maxPoolSize: 5, serverSelectionTimeoutMS: 8000, appName: 'gupta-site' });
    g.__geeMongo = c.connect().catch((e) => {
      g.__geeMongo = undefined;
      throw e;
    });
  }
  return g.__geeMongo;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export class MongoDb implements Db {
  private ready: Promise<{
    admin: Collection<Admin>;
    posts: Collection<Post>;
    stats: Collection<StatDoc>;
    visitors: Collection<VisitorDoc>;
    attempts: Collection<AttemptDoc>;
    images: Collection<ImageDoc>;
  }> | null = null;

  constructor(private uri: string, private dbName: string) {}

  private cols() {
    if (!this.ready) {
      this.ready = (async () => {
        const c = await client(this.uri);
        const db: MongoDbHandle = c.db(this.dbName);
        const cols = {
          admin: db.collection<Admin>('admin'),
          posts: db.collection<Post>('posts'),
          stats: db.collection<StatDoc>('stats'),
          visitors: db.collection<VisitorDoc>('visitors'),
          attempts: db.collection<AttemptDoc>('attempts'),
          images: db.collection<ImageDoc>('images'),
        };
        await Promise.all([
          cols.posts.createIndex({ slug: 1 }, { unique: true }),
          cols.posts.createIndex({ oldSlugs: 1 }),
          cols.posts.createIndex({ status: 1, publishedAt: -1 }),
          cols.stats.createIndex({ type: 1, day: 1 }),
          cols.visitors.createIndex({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 3 }),
        ]);
        return cols;
      })().catch((e) => {
        this.ready = null;
        throw e;
      });
    }
    return this.ready;
  }

  async getAdmin() {
    const { admin } = await this.cols();
    return (await admin.findOne({ _id: 'admin' })) as Admin | null;
  }
  async saveAdmin(a: Admin) {
    const { admin } = await this.cols();
    await admin.replaceOne({ _id: 'admin' }, a, { upsert: true });
  }

  private filterFor(q: Pick<ListQuery, 'state' | 'category' | 'q' | 'nowIso'>) {
    const f: Record<string, unknown> = {};
    if (q.state === 'live') Object.assign(f, { status: 'published', publishedAt: { $lte: q.nowIso } });
    else if (q.state === 'scheduled') Object.assign(f, { status: 'published', publishedAt: { $gt: q.nowIso } });
    else if (q.state === 'draft') Object.assign(f, { status: { $ne: 'published' } });
    if (q.category) f.category = q.category;
    const needle = (q.q || '').trim();
    if (needle) {
      const re = { $regex: escapeRe(needle.slice(0, 80)), $options: 'i' };
      f.$or = [{ title: re }, { excerpt: re }, { tags: re }];
    }
    return f;
  }

  async listPosts(q: ListQuery) {
    const { posts } = await this.cols();
    const filter = this.filterFor(q);
    const sort: Record<string, 1 | -1> = q.state === 'live' ? { publishedAt: -1 } : { updatedAt: -1 };
    const finalSort = q.featuredFirst ? { featured: -1 as const, ...sort } : sort;
    const [total, rows] = await Promise.all([
      posts.countDocuments(filter),
      posts
        .find(filter, q.withContent ? {} : { projection: { content: 0 } })
        .sort(finalSort)
        .skip((q.page - 1) * q.limit)
        .limit(q.limit)
        .toArray(),
    ]);
    const items = rows.map((p) => ({ ...p, content: q.withContent ? p.content : '' })) as Post[];
    return { items, total };
  }
  async getPostById(id: string) {
    const { posts } = await this.cols();
    return (await posts.findOne({ _id: id })) as Post | null;
  }
  async getPostBySlug(slug: string) {
    const { posts } = await this.cols();
    return (await posts.findOne({ slug })) as Post | null;
  }
  async findPostByOldSlug(slug: string) {
    const { posts } = await this.cols();
    return (await posts.findOne({ oldSlugs: slug })) as Post | null;
  }
  async slugTaken(slug: string, exceptId?: string) {
    const { posts } = await this.cols();
    const f: Record<string, unknown> = { $or: [{ slug }, { oldSlugs: slug }] };
    if (exceptId) f._id = { $ne: exceptId };
    return (await posts.countDocuments(f, { limit: 1 })) > 0;
  }
  async insertPost(p: Post) {
    const { posts } = await this.cols();
    await posts.insertOne(p);
  }
  async updatePost(id: string, p: Post) {
    const { posts } = await this.cols();
    await posts.replaceOne({ _id: id }, p);
  }
  async deletePost(id: string) {
    const { posts } = await this.cols();
    return (await posts.deleteOne({ _id: id })).deletedCount > 0;
  }
  async incPostViews(slug: string) {
    const { posts } = await this.cols();
    await posts.updateOne({ slug }, { $inc: { views: 1 } });
  }
  async postCounts(nowIso: string): Promise<PostCounts> {
    const { posts } = await this.cols();
    const [total, live, scheduled, draft, sum] = await Promise.all([
      posts.countDocuments({}),
      posts.countDocuments({ status: 'published', publishedAt: { $lte: nowIso } }),
      posts.countDocuments({ status: 'published', publishedAt: { $gt: nowIso } }),
      posts.countDocuments({ status: { $ne: 'published' } }),
      posts.aggregate([{ $group: { _id: null, v: { $sum: '$views' } } }]).toArray(),
    ]);
    return { total, live, scheduled, draft, views: (sum[0]?.v as number) || 0 };
  }
  async topPosts(limit: number, nowIso: string) {
    const { posts } = await this.cols();
    const rows = await posts
      .find({ status: 'published', publishedAt: { $lte: nowIso } }, { projection: { content: 0 } })
      .sort({ views: -1 })
      .limit(limit)
      .toArray();
    return rows.map((p) => ({ ...p, content: '' })) as Post[];
  }

  async recordVisit(v: VisitInput) {
    const { stats, visitors } = await this.cols();
    let isNew = false;
    try {
      await visitors.insertOne({ _id: `${v.day}|${v.vid}`, createdAt: new Date() });
      isNew = true;
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
    }
    const ops: AnyBulkWriteOperation<StatDoc>[] = [
      {
        updateOne: {
          filter: { _id: `d|${v.day}` },
          update: { $inc: { views: 1, visitors: isNew ? 1 : 0 }, $setOnInsert: { type: 'day', day: v.day } },
          upsert: true,
        },
      },
    ];
    const dims: [DimType, string][] = [
      ['page', v.path],
      ['ref', v.ref],
      ['country', v.country],
      ['device', v.device],
    ];
    for (const [type, key] of dims) {
      if (!key) continue;
      ops.push({
        updateOne: {
          filter: { _id: `x|${v.day}|${type}|${key}` },
          update: { $inc: { views: 1 }, $setOnInsert: { type, key, day: v.day } },
          upsert: true,
        },
      });
    }
    await stats.bulkWrite(ops, { ordered: false });
  }

  async statsBetween(fromDay: string, toDay: string): Promise<StatsResult> {
    const { stats } = await this.cols();
    const [daysRows, dimRows] = await Promise.all([
      stats.find({ type: 'day', day: { $gte: fromDay, $lte: toDay } }).sort({ day: 1 }).toArray(),
      stats
        .aggregate([
          { $match: { type: { $in: ['page', 'ref', 'country', 'device'] }, day: { $gte: fromDay, $lte: toDay } } },
          { $group: { _id: { type: '$type', key: '$key' }, views: { $sum: '$views' } } },
          { $sort: { views: -1 } },
          { $limit: 600 },
        ])
        .toArray(),
    ]);
    return {
      days: daysRows.map((d) => ({ day: d.day, views: d.views || 0, visitors: d.visitors || 0 })),
      dims: dimRows.map((r) => ({ type: r._id.type as DimType, key: r._id.key as string, views: r.views as number })),
    };
  }

  async getAttempts(key: string) {
    const { attempts } = await this.cols();
    const r = await attempts.findOne({ _id: key });
    return r ? { count: r.count, lockedUntil: r.lockedUntil, updatedAt: r.updatedAt } : null;
  }
  async setAttempts(key: string, a: Attempts) {
    const { attempts } = await this.cols();
    await attempts.replaceOne({ _id: key }, { ...a }, { upsert: true });
  }
  async clearAttempts(key: string) {
    const { attempts } = await this.cols();
    await attempts.deleteOne({ _id: key });
  }

  async saveImage(img: StoredImage) {
    const { images } = await this.cols();
    await images.insertOne({ _id: img._id, mime: img.mime, data: new Binary(img.data), size: img.size, createdAt: img.createdAt });
  }
  async getImage(id: string) {
    const { images } = await this.cols();
    const r = await images.findOne({ _id: id });
    return r ? { _id: r._id, mime: r.mime, data: Buffer.from(r.data.buffer), size: r.size, createdAt: r.createdAt } : null;
  }
}
