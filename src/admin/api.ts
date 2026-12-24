import type { Post } from '../lib/blogUtils';

export type AdminUser = { email: string; name: string; mustChangePassword: boolean };
export type Ranked = { key: string; views: number };
export type Stats = {
  range: number;
  totals: { views: number; visitors: number };
  today: { views: number; visitors: number };
  yesterday: { views: number; visitors: number };
  series: { day: string; views: number; visitors: number }[];
  topPages: Ranked[];
  referrers: Ranked[];
  countries: Ranked[];
  devices: Ranked[];
  blogs: { total: number; live: number; draft: number; scheduled: number; views: number };
  topPosts: { _id: string; title: string; slug: string; views: number }[];
  recentPosts: { _id: string; title: string; slug: string; status: string; publishedAt: string | null; updatedAt: string }[];
};
export type PostState = 'draft' | 'scheduled' | 'live';

export class AdminApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api/admin/${path}`, {
      method,
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'gee-admin' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new AdminApiError(0, 'Network error. Check your connection and try again.');
  }
  let data: { ok?: boolean; message?: string } & Record<string, unknown> = {};
  try { data = await r.json(); } catch { /* empty */ }
  if (!r.ok) throw new AdminApiError(r.status, data.message || 'Something went wrong.');
  return data as T;
}

export const api = {
  me: () => call<{ admin: AdminUser }>('GET', 'me'),
  login: (email: string, password: string) => call<{ admin: AdminUser }>('POST', 'login', { email, password }),
  logout: () => call<{ ok: true }>('POST', 'logout', {}),
  forgot: (email: string) => call<{ message: string }>('POST', 'forgot', { email }),
  reset: (email: string, code: string, newPassword: string) => call<{ admin: AdminUser }>('POST', 'reset', { email, code, newPassword }),
  changePassword: (currentPassword: string, newPassword: string) => call<{ admin: AdminUser }>('POST', 'password', { currentPassword, newPassword }),
  updateProfile: (name: string) => call<{ admin: AdminUser }>('PUT', 'profile', { name }),
  stats: (range: number) => call<Stats>('GET', `stats?range=${range}`),
  posts: (p: { state?: string; category?: string; q?: string; page?: number }) => {
    const sp = new URLSearchParams();
    Object.entries(p).forEach(([k, v]) => { if (v) sp.set(k, String(v)); });
    return call<{ posts: Post[]; total: number; pages: number }>('GET', `posts?${sp}`);
  },
  post: (id: string) => call<{ post: Post }>('GET', `posts/${id}`),
  createPost: (b: unknown) => call<{ post: Post }>('POST', 'posts', b),
  updatePost: (id: string, b: unknown) => call<{ post: Post }>('PUT', `posts/${id}`, b),
  deletePost: (id: string) => call<{ ok: true }>('DELETE', `posts/${id}`, {}),
  upload: (dataUrl: string) => call<{ url: string }>('POST', 'upload', { dataUrl }),
};

/** Shrinks an image in the browser so uploads stay small and fast. */
export async function compressImage(file: File, maxW = 1600): Promise<string> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxW / bmp.width);
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  let out = c.toDataURL('image/webp', 0.84);
  if (!out.startsWith('data:image/webp')) out = c.toDataURL('image/jpeg', 0.86);
  if (out.length > 4_200_000) out = c.toDataURL('image/jpeg', 0.7);
  return out;
}

export const passwordChecks = (p: string) => [
  { ok: p.length >= 10, label: 'At least 10 characters' },
  { ok: /[a-z]/.test(p) && /[A-Z]/.test(p), label: 'Upper and lower case letters' },
  { ok: /\d/.test(p), label: 'A number' },
  { ok: /[^A-Za-z0-9]/.test(p), label: 'A symbol (e.g. ! @ #)' },
];
