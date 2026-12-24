import type { Post } from '../../src/lib/blogUtils.js';

export type Admin = {
  _id: 'admin';
  email: string;
  name: string;
  passwordHash: string;
  passwordChangedAt: number; // ms. Old sessions stop working when this changes
  mustChangePassword: boolean;
  reset?: { hash: string; expiresAt: number; tries: number } | null;
  createdAt: string;
};

export type ListQuery = {
  state?: 'draft' | 'scheduled' | 'live' | 'all';
  category?: string;
  q?: string;
  page: number;
  limit: number;
  nowIso: string;
  withContent?: boolean;
  featuredFirst?: boolean;
};

export type VisitInput = {
  day: string; // YYYY-MM-DD (IST)
  vid: string; // daily anonymous hash
  path: string;
  ref: string; // referrer host or ''
  country: string; // 2 letters or ''
  device: 'mobile' | 'tablet' | 'desktop';
};

export type DimType = 'page' | 'ref' | 'country' | 'device';

export type StatsResult = {
  days: { day: string; views: number; visitors: number }[];
  dims: { type: DimType; key: string; views: number }[];
};

export type PostCounts = { total: number; live: number; draft: number; scheduled: number; views: number };

export type Attempts = { count: number; lockedUntil: number; updatedAt: number };

export type StoredImage = { _id: string; mime: string; data: Buffer; size: number; createdAt: string };

export interface Db {
  getAdmin(): Promise<Admin | null>;
  saveAdmin(admin: Admin): Promise<void>;

  listPosts(q: ListQuery): Promise<{ items: Post[]; total: number }>;
  getPostById(id: string): Promise<Post | null>;
  getPostBySlug(slug: string): Promise<Post | null>;
  findPostByOldSlug(slug: string): Promise<Post | null>;
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  insertPost(post: Post): Promise<void>;
  updatePost(id: string, post: Post): Promise<void>;
  deletePost(id: string): Promise<boolean>;
  incPostViews(slug: string): Promise<void>;
  postCounts(nowIso: string): Promise<PostCounts>;
  topPosts(limit: number, nowIso: string): Promise<Post[]>;

  recordVisit(v: VisitInput): Promise<void>;
  statsBetween(fromDay: string, toDay: string): Promise<StatsResult>;

  getAttempts(key: string): Promise<Attempts | null>;
  setAttempts(key: string, a: Attempts): Promise<void>;
  clearAttempts(key: string): Promise<void>;

  saveImage(img: StoredImage): Promise<void>;
  getImage(id: string): Promise<StoredImage | null>;
}
