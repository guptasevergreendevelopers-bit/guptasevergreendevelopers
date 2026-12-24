import { describe, expect, it, beforeEach } from 'vitest';
import { FileDb } from './db/file';
import { setDbForTests } from './db';
import { handleApi, type Env } from './router';
import { _resetTrackLimits } from './analytics';

const env: Env = { ADMIN_EMAIL: 'admin@example.com', ADMIN_INITIAL_PASSWORD: 'Initial#Pass123', ADMIN_SESSION_SECRET: 'x'.repeat(40), TRACK_SALT: 'salt' } as Env;
const H = { origin: 'http://localhost:5173', 'x-requested-with': 'gee-admin', host: 'localhost:5173' };
let db: FileDb;
const call = (method: string, path: string, body?: unknown, headers: Record<string, string | undefined> = {}, query: Record<string, string> = {}) =>
  handleApi({ method, path, query, headers: { ...H, ...headers }, body, ip: '1.2.3.4' }, env, { db });
const cookieOf = (r: { headers: Record<string, string | string[]> }) => String([r.headers['Set-Cookie']].flat()[0]).split(';')[0];

beforeEach(() => { db = new FileDb(null); setDbForTests(db); _resetTrackLimits(); });

describe('blog + admin api', () => {
  it('rejects unauthenticated admin access and bad CSRF', async () => {
    expect((await call('GET', '/api/admin/me')).status).toBe(401);
    expect((await call('POST', '/api/admin/login', { email: 'a', password: 'b' }, { 'x-requested-with': undefined })).status).toBe(403);
  });

  it('login, create, publish, read publicly, stats', async () => {
    const bad = await call('POST', '/api/admin/login', { email: 'admin@example.com', password: 'nope' });
    expect(bad.status).toBe(401);
    const ok = await call('POST', '/api/admin/login', { email: 'admin@example.com', password: 'Initial#Pass123' });
    expect(ok.status).toBe(200);
    const cookie = cookieOf(ok);
    const c = { cookie };
    const content = '<p>' + 'word '.repeat(450) + '</p><script>alert(1)</script>';
    const created = await call('POST', '/api/admin/posts', { title: 'Cost of Construction in Dehradun', content, category: 'Cost & Budget', status: 'published' }, c);
    expect(created.status).toBe(200);
    const post = (created.body as { post: { slug: string; readingMinutes: number; content: string } }).post;
    expect(post.slug).toBe('cost-of-construction-in-dehradun');
    expect(post.readingMinutes).toBe(3);
    expect(post.content).not.toContain('script');
    const dup = await call('POST', '/api/admin/posts', { title: 'Cost of Construction in Dehradun', content, category: 'Cost & Budget', status: 'draft' }, c);
    expect((dup.body as { post: { slug: string } }).post.slug).toBe('cost-of-construction-in-dehradun-2');

    const list = await call('GET', '/api/blog');
    expect((list.body as { posts: unknown[] }).posts).toHaveLength(1);
    expect((await call('GET', '/api/blog/cost-of-construction-in-dehradun')).status).toBe(200);
    expect((await call('GET', '/api/blog/cost-of-construction-in-dehradun-2')).status).toBe(404);

    await call('POST', '/api/track', { path: '/blog/cost-of-construction-in-dehradun' }, { 'user-agent': 'Mozilla/5.0 Chrome' });
    const stats = await call('GET', '/api/admin/stats', undefined, c, { range: '7' });
    expect(stats.status).toBe(200);
    expect(JSON.stringify(stats.body)).toContain('cost-of-construction');
  });

  it('repairs HTML that was pasted as text into the visual editor', async () => {
    const ok = await call('POST', '/api/admin/login', { email: 'admin@example.com', password: 'Initial#Pass123' });
    const c = { cookie: cookieOf(ok) };
    const pasted = '<p>&lt;h2&gt;Heading&lt;/h2&gt;</p><p>&lt;p&gt;' + 'word '.repeat(60) + '&lt;/p&gt;</p>';
    const r = await call('POST', '/api/admin/posts', { title: 'Pasted html test post', content: pasted, status: 'draft' }, c);
    const content = (r.body as { post: { content: string } }).post.content;
    expect(content).toContain('<h2>Heading</h2>');
    expect(content).not.toContain('&lt;');
  });

  it('stores uploaded images in the database and serves them', async () => {
    const ok = await call('POST', '/api/admin/login', { email: 'admin@example.com', password: 'Initial#Pass123' });
    const c = { cookie: cookieOf(ok) };
    const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const up = await call('POST', '/api/admin/upload', { dataUrl: 'data:image/png;base64,' + png }, c);
    expect(up.status).toBe(200);
    const url = (up.body as { url: string }).url;
    expect(url).toMatch(/^\/api\/img\/[a-f0-9]{24}$/);
    const got = await call('GET', url);
    expect(got.status).toBe(200);
    expect(got.headers['Content-Type']).toBe('image/png');
    expect(Buffer.isBuffer(got.body)).toBe(true);
    expect((await call('GET', '/api/img/' + 'a'.repeat(24))).status).toBe(404);
    expect((await call('POST', '/api/admin/upload', { dataUrl: 'data:image/png;base64,' + Buffer.from('not an image at all').toString('base64') }, c)).status).toBe(400);
    const post = await call('POST', '/api/admin/posts', { title: 'Image post test title', content: '<p>' + 'x '.repeat(60) + `<img src="${url}" alt="a"></p>`, coverImage: url, status: 'draft' }, c);
    expect(post.status).toBe(200);
    expect((post.body as { post: { coverImage: string; content: string } }).post.coverImage).toBe(url);
    expect((post.body as { post: { content: string } }).post.content).toContain(url);
  });

  it('password change invalidates old session', async () => {
    const ok = await call('POST', '/api/admin/login', { email: 'admin@example.com', password: 'Initial#Pass123' });
    const c1 = { cookie: cookieOf(ok) };
    const weak = await call('POST', '/api/admin/password', { currentPassword: 'Initial#Pass123', newPassword: 'short' }, c1);
    expect(weak.status).toBe(400);
    const ch = await call('POST', '/api/admin/password', { currentPassword: 'Initial#Pass123', newPassword: 'Brand#New4567x' }, c1, {});
    expect(ch.status).toBe(200);
    await new Promise((r) => setTimeout(r, 1100));
    expect((await call('GET', '/api/admin/me', undefined, c1)).status).toBe(401);
  });

  it('lockout after repeated failures', async () => {
    let last = 0;
    for (let i = 0; i < 7; i++) last = (await call('POST', '/api/admin/login', { email: 'admin@example.com', password: 'bad' + i })).status;
    expect(last).toBe(429);
  });
});
