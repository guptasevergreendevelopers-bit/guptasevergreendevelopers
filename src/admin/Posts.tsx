import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, FilePlus2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { api } from './api';
import { Alert, ConfirmDialog, Panel, Skeleton, StatusBadge, fmtDateTime, inputCls, num, useTitle, useToast } from './ui';
import { BLOG_CATEGORIES, postState, type Post } from '../lib/blogUtils';

export default function Posts() {
  useTitle('Blog posts');
  const [state, setState] = useState('');
  const [category, setCategory] = useState('');
  const [q, setQ] = useState('');
  const [dq, setDq] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ posts: Post[]; total: number; pages: number } | null>(null);
  const [err, setErr] = useState('');
  const [toDelete, setToDelete] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);
  const toast = useToast();

  useEffect(() => { const t = setTimeout(() => { setDq(q.trim()); setPage(1); }, 300); return () => clearTimeout(t); }, [q]);
  const load = useCallback(() => {
    setErr('');
    api.posts({ state, category, q: dq, page }).then(setData).catch((e: Error) => setErr(e.message));
  }, [state, category, dq, page]);
  useEffect(load, [load]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try { await api.deletePost(toDelete._id); toast('success', 'Post deleted.'); setToDelete(null); load(); }
    catch (e) { toast('error', (e as Error).message); } finally { setDeleting(false); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="font-cinzel text-2xl font-bold text-[#1C1917]">Blog posts</h1><p className="text-sm text-neutral-600">Create, edit and publish posts.</p></div>
        <Link to="/admin/posts/new" className="btn-olive-sleek px-5 py-2.5 text-sm inline-flex items-center gap-1.5"><Plus className="w-4 h-4" />New post</Link>
      </div>
      <Panel>
        <div className="grid sm:grid-cols-3 gap-3 mb-5">
          <div className="relative"><Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" /><input className={`${inputCls} pl-9`} placeholder="Search title…" aria-label="Search posts" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <div className="flex rounded-lg border border-[#D5BAA6] overflow-hidden bg-white" role="group" aria-label="Status">
            {[['', 'All'], ['live', 'Published'], ['draft', 'Drafts'], ['scheduled', 'Scheduled']].map(([v, l]) => (
              <button key={v || 'all'} type="button" aria-pressed={state === v} onClick={() => { setState(v); setPage(1); }} className={`flex-1 px-2 py-2 text-[11.5px] font-bold transition-colors ${state === v ? 'bg-[#31432B] text-white' : 'text-neutral-700 hover:bg-[#FAF8F5]'}`}>{l}</button>
            ))}
          </div>
          <select className={inputCls} aria-label="Category" value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }}>
            <option value="">All categories</option>{BLOG_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        {err && <Alert kind="error">{err}</Alert>}
        {!data && !err && <div className="space-y-3" role="status" aria-label="Loading">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-14" />)}</div>}
        {data && data.posts.length === 0 && (
          <div className="py-12 text-center space-y-3">
            <span className="mx-auto w-14 h-14 rounded-full bg-[#E6ECE2] text-[#31432B] flex items-center justify-center"><FilePlus2 className="w-6 h-6" /></span>
            <p className="font-cinzel font-bold text-[#1C1917]">{state || category || dq ? 'No posts match these filters' : 'No posts yet'}</p>
            <p className="text-sm text-neutral-500">{state || category || dq ? 'Try clearing a filter.' : 'Write your first article to get started.'}</p>
            {!(state || category || dq) && <Link to="/admin/posts/new" className="btn-olive-sleek inline-flex px-5 py-2.5 text-sm">Write a post</Link>}
          </div>
        )}
        {data && data.posts.length > 0 && (
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-[11px] uppercase tracking-wide text-neutral-500 border-b border-[#E6DFD5]"><th className="py-2 px-2">Title</th><th className="py-2 px-2 hidden md:table-cell">Category</th><th className="py-2 px-2">Status</th><th className="py-2 px-2 hidden sm:table-cell">Date</th><th className="py-2 px-2 text-right"><Eye className="w-3.5 h-3.5 inline" aria-label="Views" /></th><th className="py-2 px-2" /></tr></thead>
              <tbody>{data.posts.map((p) => {
                const st = postState(p);
                return (
                  <tr key={p._id} className="border-b border-[#EFEAE1] last:border-0 hover:bg-[#FAF8F5] transition-colors">
                    <td className="py-3 px-2 max-w-[280px]"><Link to={`/admin/posts/${p._id}`} className="font-semibold text-[#1C1917] hover:text-[#31432B] line-clamp-2">{p.title}</Link><span className="text-[11px] text-neutral-500">/blog/{p.slug}{p.featured ? ' · ★ featured' : ''}</span></td>
                    <td className="py-3 px-2 hidden md:table-cell text-neutral-600">{p.category}</td>
                    <td className="py-3 px-2"><StatusBadge state={st} /></td>
                    <td className="py-3 px-2 hidden sm:table-cell text-xs text-neutral-600 whitespace-nowrap">{fmtDateTime(st === 'draft' ? p.updatedAt : p.publishedAt)}</td>
                    <td className="py-3 px-2 text-right tabular-nums">{num(p.views)}</td>
                    <td className="py-3 px-2 whitespace-nowrap text-right">
                      {st === 'live' && <a href={`/blog/${p.slug}`} target="_blank" rel="noopener noreferrer" className="inline-block p-1.5 text-neutral-500 hover:text-[#31432B]" aria-label="View live"><Eye className="w-4 h-4" /></a>}
                      <Link to={`/admin/posts/${p._id}`} className="inline-block p-1.5 text-neutral-500 hover:text-[#31432B]" aria-label="Edit"><Pencil className="w-4 h-4" /></Link>
                      <button type="button" onClick={() => setToDelete(p)} className="p-1.5 text-neutral-500 hover:text-red-700" aria-label={`Delete ${p.title}`}><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                );
              })}</tbody>
            </table>
          </div>
        )}
        {data && data.pages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-5 text-xs">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="btn-olive-outline px-3 py-1.5 disabled:opacity-40">Previous</button>
            <span>Page {page} of {data.pages}</span>
            <button type="button" disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="btn-olive-outline px-3 py-1.5 disabled:opacity-40">Next</button>
          </div>
        )}
      </Panel>
      <ConfirmDialog open={!!toDelete} danger busy={deleting} title="Delete this post?" confirmLabel="Delete" onConfirm={confirmDelete} onCancel={() => setToDelete(null)}
        body={<>“{toDelete?.title}” will be removed permanently. This cannot be undone.</>} />
    </div>
  );
}
