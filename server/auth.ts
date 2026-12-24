import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { Admin, Db } from './db/types.js';
import { ApiError } from './http.js';

export type AuthEnv = {
  ADMIN_EMAIL?: string;
  ADMIN_NAME?: string;
  ADMIN_INITIAL_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  RESEND_API_KEY?: string;
  LEAD_FROM?: string;
  VERCEL?: string;
  NODE_ENV?: string;
};

export const COOKIE = 'gee_admin';
const SESSION_SECONDS = 12 * 60 * 60;
const MAX_FAILS = 5;
const LOCK_MS = 15 * 60 * 1000;
const RESET_MS = 10 * 60 * 1000;

const deployed = (env: AuthEnv) => !!env.VERCEL || env.NODE_ENV === 'production';

function secret(env: AuthEnv): string {
  const s = env.ADMIN_SESSION_SECRET;
  if (s && s.length >= 32) return s;
  if (deployed(env)) throw new ApiError(503, 'Admin is not set up yet (ADMIN_SESSION_SECRET).');
  return 'dev-only-secret-dev-only-secret-0000';
}

const sha = (s: string) => crypto.createHash('sha256').update(s).digest();
const same = (a: string, b: string) => crypto.timingSafeEqual(sha(a), sha(b));

export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return 'Password must be at least 10 characters.';
  if (pw.length > 100) return 'Password is too long.';
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw)) return 'Use both uppercase and lowercase letters.';
  if (!/\d/.test(pw)) return 'Add at least one number.';
  if (!/[^A-Za-z0-9]/.test(pw)) return 'Add at least one symbol (for example ! @ # ?).';
  return null;
}

export const hashPassword = (pw: string) => bcrypt.hash(pw, 11);

// ---- cookie / session ----

export function sessionCookie(env: AuthEnv, admin: Admin): string {
  const token = jwt.sign({ sub: 'admin', pv: admin.passwordChangedAt }, secret(env), { expiresIn: SESSION_SECONDS });
  const secure = deployed(env) ? '; Secure' : '';
  return `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_SECONDS}${secure}`;
}

export function clearCookie(env: AuthEnv): string {
  const secure = deployed(env) ? '; Secure' : '';
  return `${COOKIE}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return v.join('=');
  }
  return null;
}

export async function requireAdmin(db: Db, env: AuthEnv, cookieHeader: string | undefined): Promise<Admin> {
  const token = readCookie(cookieHeader, COOKIE);
  if (!token) throw new ApiError(401, 'Please sign in.');
  let payload: jwt.JwtPayload;
  try {
    payload = jwt.verify(token, secret(env), { algorithms: ['HS256'] }) as jwt.JwtPayload;
  } catch {
    throw new ApiError(401, 'Your session has expired. Please sign in again.');
  }
  const admin = await db.getAdmin();
  // A password change or reset invalidates every older session.
  if (!admin || payload.pv !== admin.passwordChangedAt) throw new ApiError(401, 'Your session has expired. Please sign in again.');
  return admin;
}

// ---- login with lock-out ----

async function locked(db: Db, key: string, now: number): Promise<number> {
  const a = await db.getAttempts(key);
  return a && a.lockedUntil > now ? a.lockedUntil - now : 0;
}
async function fail(db: Db, key: string, now: number): Promise<number> {
  const a = await db.getAttempts(key);
  const fresh = !a || now - a.updatedAt > LOCK_MS;
  const count = (fresh ? 0 : a!.count) + 1;
  await db.setAttempts(key, { count, updatedAt: now, lockedUntil: count >= MAX_FAILS ? now + LOCK_MS : 0 });
  return count;
}

export async function login(
  db: Db,
  env: AuthEnv,
  input: { email: string; password: string; ip?: string },
  now = Date.now(),
): Promise<{ admin: Admin; cookie: string }> {
  const email = input.email.trim().toLowerCase();
  const keys = [`login:ip:${input.ip || 'unknown'}`, `login:email:${email}`];
  for (const k of keys) {
    const ms = await locked(db, k, now);
    if (ms) throw new ApiError(429, `Too many attempts. Try again in ${Math.ceil(ms / 60000)} minutes.`);
  }

  let admin = await db.getAdmin();
  const bad = async () => {
    let worst = 0;
    for (const k of keys) worst = Math.max(worst, await fail(db, k, now));
    const left = MAX_FAILS - worst;
    throw new ApiError(
      401,
      left > 0
        ? `Invalid email or password. ${left} attempt${left === 1 ? '' : 's'} left.`
        : `Too many attempts. Try again in ${Math.ceil(LOCK_MS / 60000)} minutes.`,
    );
  };

  if (!admin) {
    // First sign-in ever: the account is created from the values set in the environment.
    const e = (env.ADMIN_EMAIL || '').trim().toLowerCase();
    const p = env.ADMIN_INITIAL_PASSWORD || '';
    if (!e || !p) throw new ApiError(503, 'Admin is not set up yet (ADMIN_EMAIL, ADMIN_INITIAL_PASSWORD).');
    if (!same(email, e) || !same(input.password, p)) return bad();
    admin = {
      _id: 'admin',
      email: e,
      name: env.ADMIN_NAME || 'Admin',
      passwordHash: await hashPassword(p),
      passwordChangedAt: now,
      mustChangePassword: true,
      createdAt: new Date(now).toISOString(),
    };
    await db.saveAdmin(admin);
  } else {
    // Always run bcrypt so a wrong e-mail takes as long as a wrong password.
    const ok = await bcrypt.compare(input.password, admin.passwordHash);
    if (!same(email, admin.email) || !ok) return bad();
  }

  for (const k of keys) await db.clearAttempts(k);
  return { admin, cookie: sessionCookie(env, admin) };
}

export async function changePassword(
  db: Db,
  env: AuthEnv,
  admin: Admin,
  current: string,
  next: string,
  now = Date.now(),
): Promise<{ admin: Admin; cookie: string }> {
  if (!(await bcrypt.compare(current, admin.passwordHash))) throw new ApiError(400, 'Current password is not correct.', 'currentPassword');
  const problem = passwordProblem(next);
  if (problem) throw new ApiError(400, problem, 'newPassword');
  if (next === current) throw new ApiError(400, 'New password must be different from the current one.', 'newPassword');
  const updated: Admin = {
    ...admin,
    passwordHash: await hashPassword(next),
    passwordChangedAt: now,
    mustChangePassword: false,
    reset: null,
  };
  await db.saveAdmin(updated);
  return { admin: updated, cookie: sessionCookie(env, updated) };
}

// ---- forgot / reset password by e-mail code ----

export async function startReset(
  db: Db,
  env: AuthEnv,
  emailIn: string,
  send: (to: string, code: string) => Promise<void>,
  now = Date.now(),
) {
  const admin = await db.getAdmin();
  if (!admin || !same(emailIn.trim().toLowerCase(), admin.email)) return; // never reveal whether the e-mail exists
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  await db.saveAdmin({
    ...admin,
    reset: { hash: sha(code + secret(env)).toString('hex'), expiresAt: now + RESET_MS, tries: 0 },
  });
  await send(admin.email, code);
}

export async function finishReset(
  db: Db,
  env: AuthEnv,
  input: { email: string; code: string; newPassword: string },
  now = Date.now(),
): Promise<{ admin: Admin; cookie: string }> {
  const admin = await db.getAdmin();
  const invalid = new ApiError(400, 'This code is not valid or has expired.', 'code');
  if (!admin || !admin.reset || !same(input.email.trim().toLowerCase(), admin.email)) throw invalid;
  if (admin.reset.expiresAt < now || admin.reset.tries >= 5) throw invalid;
  const ok = same(sha(input.code.trim() + secret(env)).toString('hex'), admin.reset.hash);
  if (!ok) {
    await db.saveAdmin({ ...admin, reset: { ...admin.reset, tries: admin.reset.tries + 1 } });
    throw invalid;
  }
  const problem = passwordProblem(input.newPassword);
  if (problem) throw new ApiError(400, problem, 'newPassword');
  const updated: Admin = {
    ...admin,
    passwordHash: await hashPassword(input.newPassword),
    passwordChangedAt: now,
    mustChangePassword: false,
    reset: null,
  };
  await db.saveAdmin(updated);
  return { admin: updated, cookie: sessionCookie(env, updated) };
}

export async function updateName(db: Db, admin: Admin, name: string): Promise<Admin> {
  const n = name.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (n.length < 2) throw new ApiError(400, 'Please enter a name.', 'name');
  const updated = { ...admin, name: n };
  await db.saveAdmin(updated);
  return updated;
}

export async function sendResetEmail(env: AuthEnv, to: string, code: string, fetchImpl: typeof fetch = fetch, log = console.log) {
  if (!env.RESEND_API_KEY || !env.LEAD_FROM) {
    if (deployed(env)) throw new ApiError(503, 'E-mail is not set up, so a reset code cannot be sent.');
    log(`[admin:dev-only] password reset code for ${to}: ${code}`);
    return;
  }
  const res = await fetchImpl('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.LEAD_FROM,
      to: [to],
      subject: 'Your admin password reset code',
      text: `Your code is ${code}. It is valid for 10 minutes. If you did not ask for it, ignore this e-mail.`,
    }),
  });
  if (!res.ok) throw new ApiError(502, 'Could not send the e-mail. Please try again.');
}
