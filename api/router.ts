// One Vercel Function for the whole blog + admin API (keeps us far below the 12 function limit).
// vercel.json rewrites /api/* (except /api/lead) to /api/router?p=<original path>, so we do not
// depend on catch-all file names. Routes: blog, track, page, blog-sitemap, img/:id, admin/*.
import { handleApi, type Env } from '../server/router.js';

type Req = {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};
type Res = {
  status: (n: number) => Res;
  setHeader: (k: string, v: string | string[]) => void;
  send: (b: unknown) => void;
  end: () => void;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function handler(req: Req, res: Res) {
  const url = new URL(req.url || '/', 'http://localhost');
  const headers: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(req.headers)) headers[k.toLowerCase()] = one(v);

  // Collect query values from the URL and from Vercel's parsed query (rewrite parameters).
  const merged: Record<string, string> = Object.fromEntries(url.searchParams);
  for (const [k, v] of Object.entries(req.query || {})) {
    const val = one(v as string | string[] | undefined);
    if (val !== undefined) merged[k] = val;
  }
  const { p, ...query } = merged;
  const pathname = p !== undefined ? `/api/${p.replace(/^\/+/, '')}` : url.pathname;

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const ip = one(req.headers['x-forwarded-for'])?.split(',')[0].trim() || req.socket?.remoteAddress;

  const out = await handleApi(
    { method: req.method || 'GET', path: pathname, query, headers, body, ip },
    process.env as Env,
  );

  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.status(out.status);
  if (out.body === null || out.body === undefined || out.status === 204) return res.end();
  if (typeof out.body === 'string' || Buffer.isBuffer(out.body)) return res.send(out.body);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.send(JSON.stringify(out.body));
}
