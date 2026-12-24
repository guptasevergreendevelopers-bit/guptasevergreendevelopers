// One Vercel Function for the whole blog + admin API (keeps us far below the 12 function limit).
// Routes: /api/blog, /api/blog/:slug, /api/track, /api/page, /api/blog-sitemap, /api/admin/*
// (/api/lead keeps its own file.)
import { handleApi, type Env } from '../server/router.js';

type Req = {
  method?: string;
  url?: string;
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

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const ip = one(req.headers['x-forwarded-for'])?.split(',')[0].trim() || req.socket?.remoteAddress;

  const out = await handleApi(
    { method: req.method || 'GET', path: url.pathname, query: Object.fromEntries(url.searchParams), headers, body, ip },
    process.env as Env,
  );

  for (const [k, v] of Object.entries(out.headers)) res.setHeader(k, v);
  res.status(out.status);
  if (out.body === null || out.body === undefined || out.status === 204) return res.end();
  if (typeof out.body === 'string' || Buffer.isBuffer(out.body)) return res.send(out.body);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.send(JSON.stringify(out.body));
}
