import type { Post } from './blogUtils';

export type PublicPost = Omit<Post, 'oldSlugs' | 'views' | 'status'>;
export type ListData = { posts: PublicPost[]; total: number; page: number; pages: number; category: string };
export type PostData = { post: PublicPost; related: PublicPost[] };

type Injected = ({ kind: 'list' } & ListData) | ({ kind: 'post' } & PostData) | { kind: 'missing' };

/** Server-rendered pages embed their data so the first paint needs no extra request. */
export function readInjected(): Injected | null {
  try {
    const el = document.getElementById('__BLOG_DATA__');
    if (!el?.textContent) return null;
    return JSON.parse(el.textContent) as Injected;
  } catch {
    return null;
  }
}
export function clearInjected() {
  document.getElementById('__BLOG_DATA__')?.remove();
}

async function getJson<T>(url: string): Promise<T> {
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (r.status === 404) throw new Error('not-found');
  if (!r.ok) throw new Error('failed');
  return (await r.json()) as T;
}

export const fetchPosts = (params: { page?: number; category?: string; q?: string }) => {
  const sp = new URLSearchParams();
  if (params.page && params.page > 1) sp.set('page', String(params.page));
  if (params.category) sp.set('category', params.category);
  if (params.q) sp.set('q', params.q);
  return getJson<ListData>(`/api/blog?${sp}`);
};
export const fetchPost = (slug: string) =>
  getJson<PostData & { redirectTo?: string }>(`/api/blog/${encodeURIComponent(slug)}`);
