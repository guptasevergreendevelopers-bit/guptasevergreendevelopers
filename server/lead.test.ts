import { describe, expect, test, vi, beforeEach } from 'vitest';
import { handleLead, _resetLimits } from './lead';

const good = {
  source: 'contact_form', name: '  Sanjeev   Rawat ', phone: '+91 98765 43210',
  location: 'Rajpur Road', projectType: 'Turnkey Villa', consent: true,
};
const env = { RESEND_API_KEY: 're_x', LEAD_TO: 'vansh@guptasevergreendevelopers.com', LEAD_FROM: 'Site <leads@x.com>', VERCEL: '1' };
const ok = () => vi.fn(async () => new Response('{}', { status: 200 }));
const log = () => {};
beforeEach(() => _resetLimits());

describe('handleLead', () => {
  test('valid lead: emails vansh@ with cleaned fields', async () => {
    const f = ok();
    const r = await handleLead({ ...good, email: 'A@B.com', message: ' hi ' }, { env, fetchImpl: f as any, log });
    expect(r).toEqual({ status: 200, body: { ok: true } });
    const sent = JSON.parse((f.mock.calls[0] as any)[1].body);
    expect(sent.to).toEqual(['vansh@guptasevergreendevelopers.com']);
    expect(sent.text).toContain('Name: Sanjeev Rawat');
    expect(sent.text).toContain('Phone: 9876543210');
    expect(sent.reply_to).toBe('a@b.com');
  });
  test('rejects bad input and sends nothing', async () => {
    const f = ok();
    for (const bad of [{ phone: '123' }, { consent: false }, { name: 'A' }, { email: 'nope' }, { location: '' }]) {
      const r = await handleLead({ ...good, ...bad }, { env, fetchImpl: f as any, log });
      expect(r.status).toBe(400);
    }
    expect(f).not.toHaveBeenCalled();
  });
  test('honeypot: 200 but no email', async () => {
    const f = ok();
    const r = await handleLead({ ...good, website: 'http://spam' }, { env, fetchImpl: f as any, log });
    expect(r.status).toBe(200); expect(f).not.toHaveBeenCalled();
  });
  test('duplicate within 10 min sends once', async () => {
    const f = ok();
    await handleLead(good, { env, fetchImpl: f as any, log, now: 1_000_000 });
    await handleLead(good, { env, fetchImpl: f as any, log, now: 1_000_000 + 60_000 });
    expect(f).toHaveBeenCalledTimes(1);
  });
  test('4th lead from one number in an hour is blocked', async () => {
    const f = ok(); let t = 1_000_000;
    for (let n = 0; n < 3; n++) { await handleLead(good, { env, fetchImpl: f as any, log, now: t, ip: 'a' + n }); t += 11 * 60_000; }
    const r = await handleLead(good, { env, fetchImpl: f as any, log, now: t, ip: 'z' });
    expect(r.status).toBe(400); expect(f).toHaveBeenCalledTimes(3);
  });
  test('html in fields is escaped in the email', async () => {
    const f = ok();
    await handleLead({ ...good, name: '<b>Evil</b> Name' }, { env, fetchImpl: f as any, log });
    expect(JSON.parse((f.mock.calls[0] as any)[1].body).html).not.toContain('<b>Evil</b>');
  });
  test('Resend failure -> 502 (visitor sees an error, not fake success)', async () => {
    const f = vi.fn(async () => new Response('no', { status: 422 }));
    const r = await handleLead(good, { env, fetchImpl: f as any, log });
    expect(r.status).toBe(502); expect(r.body.ok).toBe(false);
  });
  test('deployed without keys -> 500, local dev without keys -> ok + printed', async () => {
    expect((await handleLead(good, { env: { VERCEL: '1' }, log })).status).toBe(500);
    _resetLimits();
    const l = vi.fn();
    expect((await handleLead(good, { env: {}, log: l })).status).toBe(200);
    expect(l).toHaveBeenCalled();
  });
  test('foreign Origin is refused', async () => {
    const r = await handleLead(good, { env, origin: 'https://evil.example', fetchImpl: ok() as any, log });
    expect(r.status).toBe(403);
  });
});
