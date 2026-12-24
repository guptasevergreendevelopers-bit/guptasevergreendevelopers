import { expect, test, vi } from 'vitest';
import handler from '../api/lead';

function run(method: string, body: unknown, headers: Record<string, string> = {}) {
  const out: { status?: number; json?: any; headers: Record<string, string> } = { headers: {} };
  const res: any = {
    status(n: number) { out.status = n; return res; },
    setHeader(k: string, v: string) { out.headers[k] = v; },
    json(b: unknown) { out.json = b; },
    end() {},
  };
  return handler({ method, body, headers } as any, res).then(() => out);
}

test('GET is refused', async () => {
  expect((await run('GET', undefined)).status).toBe(405);
});
test('POST valid (local env, no keys) -> 200; string body parsed; no-store', async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  const r = await run('POST', JSON.stringify({ source: 'contact_form', name: 'Test User', phone: '9876543299', location: 'Dehradun', projectType: 'Villa', consent: true }), { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' });
  expect(r.status).toBe(200); expect(r.json).toEqual({ ok: true }); expect(r.headers['Cache-Control']).toBe('no-store');
});
test('POST garbage -> 400', async () => {
  expect((await run('POST', 'not json')).status).toBe(400);
});
