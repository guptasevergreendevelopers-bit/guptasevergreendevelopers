// Lead handling logic. No framework code in here, so the same function runs
//   - on Vercel (api/lead.ts), and
//   - in `npm run dev` (vite.config.ts), and
//   - in tests.
import { LIMITS, clean, isValidEmail, normalizePhone } from '../src/lib/validation.js';

export type LeadEnv = {
  RESEND_API_KEY?: string;
  LEAD_TO?: string; // who receives the leads, comma separated
  LEAD_FROM?: string; // e.g. Website <leads@guptasevergreendevelopers.com>
  VERCEL?: string; // set automatically on Vercel
  NODE_ENV?: string;
};

export type LeadResult = { status: number; body: { ok: boolean; field?: string; message?: string } };

type Ctx = {
  env: LeadEnv;
  ip?: string;
  origin?: string | null;
  fetchImpl?: typeof fetch;
  now?: number;
  log?: (...a: unknown[]) => void;
};

const HOUR = 60 * 60 * 1000;
const TEN_MIN = 10 * 60 * 1000;

// Best-effort limits. Vercel can run several copies of this function, each with
// its own memory, so this slows spam down but cannot stop a determined attacker.
const byIp = new Map<string, number[]>();
const byPhone = new Map<string, number[]>();
export function _resetLimits() {
  byIp.clear();
  byPhone.clear();
}

function recent(map: Map<string, number[]>, key: string, now: number, windowMs: number) {
  const arr = (map.get(key) ?? []).filter((t) => now - t < windowMs);
  map.set(key, arr);
  return arr;
}

const bad = (field: string, message: string): LeadResult => ({
  status: 400,
  body: { ok: false, field, message },
});

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export function originAllowed(origin: string | null | undefined) {
  if (!origin) return true; // server-to-server or same-origin GET-less posts
  try {
    const h = new URL(origin).hostname;
    return (
      h === 'guptasevergreendevelopers.com' ||
      h === 'www.guptasevergreendevelopers.com' ||
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h.endsWith('.vercel.app')
    );
  } catch {
    return false;
  }
}

export async function handleLead(raw: unknown, ctx: Ctx): Promise<LeadResult> {
  const { env } = ctx;
  const now = ctx.now ?? Date.now();
  const log = ctx.log ?? console.log;
  const doFetch = ctx.fetchImpl ?? fetch;

  if (!originAllowed(ctx.origin)) {
    return { status: 403, body: { ok: false, message: 'Not allowed.' } };
  }
  if (!raw || typeof raw !== 'object') return bad('form', 'Invalid request.');
  const b = raw as Record<string, unknown>;

  // Honeypot: real visitors never fill this. Pretend it worked.
  if (str(b.website).trim() !== '') return { status: 200, body: { ok: true } };

  const name = clean(str(b.name));
  if (name.length < 2 || name.length > LIMITS.name) return bad('name', 'Please enter your full name.');

  const phone = normalizePhone(str(b.phone));
  if (!phone) return bad('phone', 'Please enter a valid 10-digit Indian mobile number.');

  let email: string | undefined;
  if (clean(str(b.email)) !== '') {
    email = clean(str(b.email)).toLowerCase();
    if (!isValidEmail(email)) return bad('email', 'Please enter a valid email address.');
  }

  const location = clean(str(b.location));
  if (location.length < 2 || location.length > LIMITS.location) {
    return bad('location', 'Please enter the project location.');
  }
  const projectType = clean(str(b.projectType)).slice(0, LIMITS.projectType);
  if (!projectType) return bad('projectType', 'Please choose a project type.');
  if (b.consent !== true) return bad('consent', 'Please tick the consent box so we can contact you.');

  const source = b.source === 'consultation_popup' ? 'Consultation popup' : 'Contact page form';
  const area = clean(str(b.areaSqft)).slice(0, LIMITS.area);
  const estimate = clean(str(b.estimate)).slice(0, LIMITS.estimate);
  const message = clean(str(b.message), true).slice(0, LIMITS.message);
  const page = clean(str(b.pageUrl)).slice(0, LIMITS.pageUrl);

  // Duplicate within 10 minutes (double click): say OK, send nothing twice.
  const p = recent(byPhone, phone, now, HOUR);
  if (p.some((t) => now - t < TEN_MIN)) return { status: 200, body: { ok: true } };
  if (p.length >= 3) {
    return bad('phone', 'Too many requests from this number. Please call us on +91 95483 93798.');
  }
  const ipKey = ctx.ip || 'unknown';
  const i = recent(byIp, ipKey, now, HOUR);
  if (i.length >= 6) {
    return bad('form', 'Too many requests. Please call or WhatsApp us on +91 95483 93798.');
  }

  const rows: [string, string][] = (
    [
      ['Name', name],
      ['Phone', phone],
      ['Email', email ?? ''],
      ['Location', location],
      ['Project', projectType],
      ['Area (sq.ft)', area],
      ['Estimate shown', estimate],
      ['Message', message],
      ['Form', source],
      ['Page', page],
    ] as [string, string][]
  ).filter(([, v]) => v);

  const to = (env.LEAD_TO ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const from = env.LEAD_FROM;
  const key = env.RESEND_API_KEY;
  const deployed = !!env.VERCEL || env.NODE_ENV === 'production';

  if (!key || to.length === 0 || !from) {
    if (deployed) {
      log('[lead] email is not configured (RESEND_API_KEY / LEAD_TO / LEAD_FROM)');
      return { status: 500, body: { ok: false, message: 'The form is not available right now. Please call or WhatsApp us.' } };
    }
    // Local development: show the lead in the terminal instead of emailing it.
    log('[lead:dev-only, no email sent]\n' + rows.map(([k, v]) => `  ${k}: ${v}`).join('\n'));
    p.push(now); i.push(now);
    return { status: 200, body: { ok: true } };
  }

  const text = rows.map(([k, v]) => `${k}: ${v}`).join('\n');
  const html =
    '<table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">' +
    rows
      .map(
        ([k, v]) =>
          `<tr><td style="color:#555;vertical-align:top"><b>${esc(k)}</b></td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`,
      )
      .join('') +
    '</table>';

  try {
    const res = await doFetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from,
        to,
        subject: `New enquiry: ${name} (${phone}) - ${projectType}`,
        text,
        html,
        ...(email ? { reply_to: email } : {}),
      }),
    });
    if (!res.ok) {
      log('[lead] Resend rejected the email, HTTP', res.status);
      return { status: 502, body: { ok: false, message: 'Could not send your request. Please call or WhatsApp us on +91 95483 93798.' } };
    }
  } catch {
    log('[lead] could not reach Resend');
    return { status: 502, body: { ok: false, message: 'Could not send your request. Please call or WhatsApp us on +91 95483 93798.' } };
  }

  p.push(now); i.push(now);
  return { status: 200, body: { ok: true } };
}
