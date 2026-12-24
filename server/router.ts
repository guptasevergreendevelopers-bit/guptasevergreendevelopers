import { PostInput } from '../src/lib/blogUtils.js';
import { assertRange, dashboard, track } from './analytics.js';
import {
  changePassword, clearCookie, finishReset, login, passwordProblem, requireAdmin, sendResetEmail, startReset, updateName,
  type AuthEnv,
} from './auth.js';
import { createPost, updatePost } from './blogService.js';
import { getDb, NotConfiguredError, type DbEnv } from './db/index.js';
import type { Db } from './db/types.js';
import { ApiError, json, str, type ApiReq, type ApiRes } from './http.js';
import { saveImage } from './images.js';
import { originAllowed } from './lead.js';
import {
  getPublic, getTemplate, listPublic, originFromHost, renderListPage, renderNotFound, renderPostPage, renderSitemap,
} from './seoPage.js';

export type Env = DbEnv & AuthEnv & { TRACK_SALT?: string };

type Deps = { db?: Db; fetchImpl?: typeof fetch; now?: number; log?: (...a: unknown[]) => void };

const PUBLIC_CACHE = 'public, s-maxage=60, stale-while-revalidate=300';
const noIndex = { 'X-Robots-Tag': 'noindex, nofollow' };

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

export async function handleApi(req: ApiReq, env: Env, deps: Deps = {}): Promise<ApiRes> {
  try {
    return await route(req, env, deps);
  } catch (e) {
    if (e instanceof ApiError) return json(e.status, { ok: false, message: e.message, field: e.field });
    if (e instanceof NotConfiguredError) return json(503, { ok: false, message: 'This feature is not set up yet.' });
    console.error('[api] unexpected error:', e instanceof Error ? e.message : 'unknown');
    return json(500, { ok: false, message: 'Something went wrong. Please try again.' });
  }
}

async function route(req: ApiReq, env: Env, deps: Deps): Promise<ApiRes> {
  const seg = req.path.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const m = req.method.toUpperCase();
  const now = deps.now ?? Date.now();
  const getDbNow = () => deps.db ?? getDb(env);

  // ---------- public ----------
  if (seg[0] === 'blog' && m === 'GET' && seg.length <= 2) {
    const db = getDbNow();
    if (seg.length === 1) {
      const data = await listPublic(db, {
        page: Number(req.query.page) || 1,
        category: req.query.category,
        q: str(req.query.q, 80),
        limit: Number(req.query.limit) || undefined,
      }, new Date(now));
      return json(200, { ok: true, ...data }, { 'Cache-Control': PUBLIC_CACHE });
    }
    const r = await getPublic(db, seg[1].toLowerCase(), new Date(now));
    if (!r) return json(404, { ok: false, message: 'Post not found.' });
    if ('redirectTo' in r) return json(200, { ok: true, redirectTo: r.redirectTo }, { 'Cache-Control': PUBLIC_CACHE });
    return json(200, { ok: true, ...r }, { 'Cache-Control': PUBLIC_CACHE });
  }

  if (seg[0] === 'track' && m === 'POST') {
    if (!originAllowed(req.headers.origin)) return json(403, { ok: false });
    await track(getDbNow(), env, { body: req.body, ip: req.ip, ua: req.headers['user-agent'], country: req.headers['x-vercel-ip-country'] }, now);
    return json(204, null);
  }

  if (seg[0] === 'page' && m === 'GET') {
    const db = getDbNow();
    const template = await getTemplate(originFromHost(req.headers.host), deps.fetchImpl);
    const html = (status: number, body: string): ApiRes => ({
      status,
      headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': status === 200 ? PUBLIC_CACHE : 'public, s-maxage=30' },
      body,
    });
    if (req.query.kind === 'list') {
      const data = await listPublic(db, { page: Number(req.query.page) || 1, category: req.query.category }, new Date(now));
      return html(200, renderListPage(template, data));
    }
    const slug = str(req.query.slug, 120).toLowerCase();
    const r = await getPublic(db, slug, new Date(now));
    if (!r) return html(404, renderNotFound(template));
    if ('redirectTo' in r) return { status: 301, headers: { Location: `/blog/${r.redirectTo}`, 'Cache-Control': PUBLIC_CACHE }, body: '' };
    return html(200, renderPostPage(template, r.post, r.related));
  }

  if (seg[0] === 'img' && seg.length === 2 && m === 'GET') {
    const id = /^[a-f0-9]{24}$/.test(seg[1]) ? seg[1] : '';
    const img = id ? await getDbNow().getImage(id) : null;
    if (!img) return json(404, { ok: false, message: 'Image not found.' });
    return {
      status: 200,
      headers: {
        'Content-Type': img.mime,
        'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
      body: img.data,
    };
  }

  if (seg[0] === 'blog-sitemap' && m === 'GET') {
    const xml = await renderSitemap(getDbNow(), new Date(now));
    return { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': PUBLIC_CACHE }, body: xml };
  }

  // ---------- admin ----------
  if (seg[0] === 'admin') return admin(seg.slice(1), m, req, env, deps, now);

  return json(404, { ok: false, message: 'Not found.' });
}

async function admin(seg: string[], m: string, req: ApiReq, env: Env, deps: Deps, now: number): Promise<ApiRes> {
  const db = deps.db ?? getDb(env);
  const h = (extra: Record<string, string | string[]> = {}) => ({ ...noIndex, ...extra });
  const ok = (body: unknown, extra: Record<string, string | string[]> = {}) => json(200, body, h(extra));

  // Every change must come from our own pages: custom header + same-origin check
  // (the cookie is also SameSite=Strict).
  if (m !== 'GET') {
    if (req.headers['x-requested-with'] !== 'gee-admin' || !originAllowed(req.headers.origin)) {
      throw new ApiError(403, 'Request not allowed.');
    }
  }
  const body = obj(req.body);

  // --- no session needed ---
  if (seg[0] === 'login' && m === 'POST') {
    const r = await login(db, env, { email: str(body.email, 200), password: str(body.password, 200), ip: req.ip }, now);
    return ok({ ok: true, admin: me(r.admin) }, { 'Set-Cookie': r.cookie });
  }
  if (seg[0] === 'logout' && m === 'POST') return ok({ ok: true }, { 'Set-Cookie': clearCookie(env) });
  if (seg[0] === 'forgot' && m === 'POST') {
    await startReset(db, env, str(body.email, 200), (to, code) => sendResetEmail(env, to, code, deps.fetchImpl, deps.log), now);
    return ok({ ok: true, message: 'If this e-mail belongs to the admin, a 6-digit code has been sent.' });
  }
  if (seg[0] === 'reset' && m === 'POST') {
    const r = await finishReset(db, env, { email: str(body.email, 200), code: str(body.code, 12), newPassword: str(body.newPassword, 200) }, now);
    return ok({ ok: true, admin: me(r.admin) }, { 'Set-Cookie': r.cookie });
  }

  // --- session needed ---
  const a = await requireAdmin(db, env, req.headers.cookie);

  if (seg[0] === 'me' && m === 'GET') return ok({ ok: true, admin: me(a) });
  if (seg[0] === 'profile' && m === 'PUT') {
    const u = await updateName(db, a, str(body.name, 100));
    return ok({ ok: true, admin: me(u) });
  }
  if (seg[0] === 'password' && m === 'POST') {
    const r = await changePassword(db, env, a, str(body.currentPassword, 200), str(body.newPassword, 200), now);
    return ok({ ok: true, admin: me(r.admin) }, { 'Set-Cookie': r.cookie });
  }
  if (seg[0] === 'password-check' && m === 'POST') return ok({ ok: true, problem: passwordProblem(str(body.password, 200)) });

  if (seg[0] === 'stats' && m === 'GET') return ok({ ok: true, ...(await dashboard(db, assertRange(req.query.range), now)) });

  if (seg[0] === 'upload' && m === 'POST') {
    const url = await saveImage(db, str(body.dataUrl, 5_000_000));
    return ok({ ok: true, url });
  }

  if (seg[0] === 'posts') {
    const nowIso = new Date(now).toISOString();
    if (seg.length === 1 && m === 'GET') {
      const state = ['draft', 'scheduled', 'live'].includes(req.query.state) ? (req.query.state as 'draft' | 'scheduled' | 'live') : 'all';
      const r = await db.listPosts({
        state, category: req.query.category || undefined, q: str(req.query.q, 80),
        page: Math.max(1, Number(req.query.page) || 1), limit: 15, nowIso,
      });
      return ok({ ok: true, posts: r.items, total: r.total, pages: Math.max(1, Math.ceil(r.total / 15)) });
    }
    if (seg.length === 1 && m === 'POST') return ok({ ok: true, post: await createPost(db, body as PostInput) });
    if (seg.length === 2) {
      const id = seg[1];
      if (m === 'GET') {
        const p = await db.getPostById(id);
        if (!p) throw new ApiError(404, 'Post not found.');
        return ok({ ok: true, post: p });
      }
      if (m === 'PUT') return ok({ ok: true, post: await updatePost(db, id, body as PostInput) });
      if (m === 'DELETE') {
        if (!(await db.deletePost(id))) throw new ApiError(404, 'Post not found.');
        return ok({ ok: true });
      }
    }
  }
  throw new ApiError(404, 'Not found.');
}

const me = (a: { email: string; name: string; mustChangePassword: boolean }) => ({
  email: a.email, name: a.name, mustChangePassword: a.mustChangePassword,
});
