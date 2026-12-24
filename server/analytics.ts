import crypto from 'node:crypto';
import type { Db, DimType, StatsResult } from './db/types.js';
import { ApiError, str } from './http.js';

export const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|gtmetrix|preview|monitor|uptime|curl|wget|python|axios|node-fetch|go-http|java\//i;

/** Date in India (IST), as YYYY-MM-DD. */
export const istDay = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 10);

const deviceOf = (ua: string): 'mobile' | 'tablet' | 'desktop' => {
  if (/ipad|tablet|kindle|silk/i.test(ua)) return 'tablet';
  if (/mobi|android|iphone|ipod/i.test(ua)) return 'mobile';
  return 'desktop';
};

const hits = new Map<string, number[]>();
export function _resetTrackLimits() {
  hits.clear();
}

export type TrackEnv = { ADMIN_SESSION_SECRET?: string; TRACK_SALT?: string };

/**
 * Counts a page view without cookies and without storing the IP address.
 * The visitor id is a hash of IP + browser + date + a secret salt, so it changes every day
 * and cannot be turned back into an IP.
 */
export async function track(
  db: Db,
  env: TrackEnv,
  input: { body: unknown; ip?: string; ua?: string; country?: string },
  now = Date.now(),
): Promise<void> {
  const b = (input.body && typeof input.body === 'object' ? input.body : {}) as Record<string, unknown>;
  const ua = (input.ua || '').slice(0, 300);
  if (!ua || BOT_RE.test(ua)) return;

  let p = str(b.path, 200).split('?')[0].split('#')[0];
  if (!/^\/[A-Za-z0-9\-_/.]*$/.test(p) || p.length > 120) return;
  if (p.length > 1) p = p.replace(/\/+$/, '');
  if (p.startsWith('/admin') || p.startsWith('/api')) return;

  const ipKey = input.ip || 'unknown';
  const recent = (hits.get(ipKey) || []).filter((t) => now - t < 60_000);
  if (recent.length >= 60) return;
  recent.push(now);
  hits.set(ipKey, recent);

  const day = istDay(now);
  const salt = env.TRACK_SALT || env.ADMIN_SESSION_SECRET || 'gee-dev-salt';
  const vid = crypto.createHash('sha256').update(`${salt}|${day}|${ipKey}|${ua}`).digest('hex').slice(0, 20);

  let ref = '';
  const rawRef = str(b.ref, 300);
  if (rawRef) {
    try {
      const h = new URL(rawRef).hostname.replace(/^www\./, '');
      if (h && !h.endsWith('guptasevergreendevelopers.com') && !h.endsWith('.vercel.app')) ref = h.slice(0, 80);
    } catch { /* not a URL */ }
  }
  const country = /^[A-Z]{2}$/.test(input.country || '') ? (input.country as string) : '';

  await db.recordVisit({ day, vid, path: p, ref, country, device: deviceOf(ua) });
  const m = /^\/blog\/([a-z0-9-]+)$/.exec(p);
  if (m) await db.incPostViews(m[1]);
}

// ---- dashboard ----

export type DayPoint = { day: string; views: number; visitors: number };
export type Ranked = { key: string; views: number };

const top = (r: StatsResult, type: DimType, n: number): Ranked[] =>
  r.dims
    .filter((d) => d.type === type)
    .sort((a, b) => b.views - a.views)
    .slice(0, n)
    .map((d) => ({ key: d.key, views: d.views }));

export async function dashboard(db: Db, rangeIn: number, now = Date.now()) {
  const range = [7, 30, 90].includes(rangeIn) ? rangeIn : 30;
  const toDay = istDay(now);
  const fromDay = istDay(now - (range - 1) * 86400_000);
  const nowIso = new Date(now).toISOString();

  const [stats, counts, topPosts, recent] = await Promise.all([
    db.statsBetween(fromDay, toDay),
    db.postCounts(nowIso),
    db.topPosts(5, nowIso),
    db.listPosts({ state: 'all', page: 1, limit: 5, nowIso }),
  ]);

  const byDay = new Map(stats.days.map((d) => [d.day, d]));
  const series: DayPoint[] = [];
  for (let i = range - 1; i >= 0; i--) {
    const day = istDay(now - i * 86400_000);
    const d = byDay.get(day);
    series.push({ day, views: d?.views || 0, visitors: d?.visitors || 0 });
  }
  const sum = (k: 'views' | 'visitors') => series.reduce((s, d) => s + d[k], 0);
  const today = series[series.length - 1];
  const yesterday = series[series.length - 2] || { day: '', views: 0, visitors: 0 };

  return {
    range,
    totals: { views: sum('views'), visitors: sum('visitors') },
    today: { views: today.views, visitors: today.visitors },
    yesterday: { views: yesterday.views, visitors: yesterday.visitors },
    series,
    topPages: top(stats, 'page', 10),
    referrers: top(stats, 'ref', 8),
    countries: top(stats, 'country', 8),
    devices: top(stats, 'device', 3),
    blogs: counts,
    topPosts: topPosts.map((p) => ({ _id: p._id, title: p.title, slug: p.slug, views: p.views })),
    recentPosts: recent.items.map((p) => ({
      _id: p._id, title: p.title, slug: p.slug, status: p.status, publishedAt: p.publishedAt, updatedAt: p.updatedAt,
    })),
  };
}

export function assertRange(v: string | undefined): number {
  const n = Number(v || 30);
  if (![7, 30, 90].includes(n)) throw new ApiError(400, 'Range must be 7, 30 or 90.');
  return n;
}
