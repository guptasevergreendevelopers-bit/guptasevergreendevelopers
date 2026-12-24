// Vercel Function: POST /api/lead
import { handleLead } from '../server/lead.js';

type Req = {
  method?: string;
  body?: unknown;
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
};
type Res = {
  status: (n: number) => Res;
  setHeader: (k: string, v: string) => void;
  json: (b: unknown) => void;
  end: () => void;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function handler(req: Req, res: Res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ ok: false, message: 'Method not allowed.' });
    return;
  }
  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const ip = one(req.headers['x-forwarded-for'])?.split(',')[0].trim() || req.socket?.remoteAddress;
  const out = await handleLead(body, {
    env: process.env as Record<string, string | undefined>,
    ip,
    origin: one(req.headers.origin),
  });
  res.status(out.status).json(out.body);
}
