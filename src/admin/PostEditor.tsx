import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ImagePlus, Trash2 } from 'lucide-react';
import { api, AdminApiError, compressImage } from './api';
import { Alert, ConfirmDialog, DashSkeleton, Field, Panel, Skeleton, StatusBadge, SubmitButton, inputCls, useTitle, useToast } from './ui';
import { BLOG_CATEGORIES, BLOG_LIMITS, SITE_URL, excerptFrom, postState, readingMinutes, slugify, stripHtml, type Post } from '../lib/blogUtils';

const JoditEditor = lazy(() => import('jodit-react'));
import 'jodit/es2021/jodit.min.css';

type Form = {
  title: string; slug: string; excerpt: string; content: string; coverImage: string; coverAlt: string;
  category: string; tags: string; author: string; status: 'draft' | 'published'; publishedAt: string;
  featured: boolean; metaTitle: string; metaDescription: string;
};
const blank: Form = {
  title: '', slug: '', excerpt: '', content: '', coverImage: '', coverAlt: '', category: BLOG_CATEGORIES[0], tags: '',
  author: "Gupta's Evergreen Team", status: 'draft', publishedAt: '', featured: false, metaTitle: '', metaDescription: '',
};
const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso); const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fromPost = (p: Post): Form => ({
  title: p.title, slug: p.slug, excerpt: p.excerpt, content: p.content, coverImage: p.coverImage, coverAlt: p.coverAlt,
  category: p.category, tags: p.tags.join(', '), author: p.author, status: p.status, publishedAt: toLocalInput(p.publishedAt),
  featured: p.featured, metaTitle: p.metaTitle, metaDescription: p.metaDescription,
});

export default function PostEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const isNew = !id;
  useTitle(isNew ? 'New post' : 'Edit post');
  const [f, setF] = useState<Form>(blank);
  const [loaded, setLoaded] = useState(isNew);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saved, setSaved] = useState<Post | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<{ k: 'error' | 'success'; t: string } | null>(null);
  const toast = useToast();
  const [askDelete, setAskDelete] = useState(false);
  const liveContent = useRef<string | null>(null); // latest editor HTML (also while typing in Source mode)
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bodyFileRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<{ s?: { insertHTML: (h: string) => void } } | null>(null);

  useEffect(() => {
    if (!id) return;
    api.post(id).then((r) => { setF(fromPost(r.post)); setSaved(r.post); setSlugTouched(true); setLoaded(true); })
      .catch((e: Error) => setMsg({ k: 'error', t: e.message }));
  }, [id]);

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((p) => ({ ...p, [k]: v })); setDirty(true); };
  const onTitle = (v: string) => setF((p) => ({ ...p, title: v, slug: slugTouched ? p.slug : slugify(v) })) ;

  const mins = readingMinutes(f.content);
  const words = stripHtml(f.content).split(/\s+/).filter(Boolean).length;
  const shownTitle = f.metaTitle || `${f.title || 'Post title'} | Gupta's Evergreen Developers`;
  const shownDesc = f.metaDescription || f.excerpt || excerptFrom(f.content, 160) || 'Description will be taken from the start of your post.';

  const checks = [
    { ok: f.title.length >= 30 && f.title.length <= 65, t: 'Title is 30–65 characters (best for Google)' },
    { ok: (f.metaDescription || f.excerpt).length >= 110 && (f.metaDescription || f.excerpt).length <= 160, t: 'Description is 110–160 characters' },
    { ok: !!f.coverImage, t: 'Cover image added' },
    { ok: !!f.coverImage && f.coverAlt.trim().length > 4, t: 'Cover image has alt text' },
    { ok: words >= 300, t: `At least 300 words (now ${words})` },
    { ok: /<h2[\s>]/i.test(f.content), t: 'Uses at least one H2 heading' },
  ];

  const uploadFile = async (file: File): Promise<string> => {
    const data = await compressImage(file);
    return (await api.upload(data)).url;
  };
  const onCover = async (file?: File) => {
    if (!file) return;
    setUploading(true); setMsg(null);
    try { set('coverImage', await uploadFile(file)); }
    catch (e) { setMsg({ k: 'error', t: e instanceof Error ? e.message : 'Upload failed.' }); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ''; }
  };
  const onBodyImage = async (file?: File) => {
    if (!file) return;
    setUploading(true); setMsg(null);
    try {
      const url = await uploadFile(file);
      editorRef.current?.s?.insertHTML(`<p><img src="${url}" alt="" /></p>`);
    } catch (e) { setMsg({ k: 'error', t: e instanceof Error ? e.message : 'Upload failed.' }); }
    finally { setUploading(false); if (bodyFileRef.current) bodyFileRef.current.value = ''; }
  };

  const config = useMemo(() => ({
    readonly: false,
    defaultMode: 2, // open in Source (HTML) mode so HTML can be pasted straight away
    sourceEditor: 'area' as const, // plain textarea: no external script needed
    height: 520,
    minHeight: 360,
    placeholder: 'Write your post here…',
    toolbarAdaptive: true,
    toolbarSticky: false,
    showCharsCounter: false,
    showWordsCounter: false,
    showXPathInStatusbar: false,
    askBeforePasteHTML: false,
    askBeforePasteFromWord: false,
    defaultActionOnPaste: 'insert_clear_html' as const,
    uploader: { insertImageAsBase64URI: false },
    buttons: [
      'paragraph', 'bold', 'italic', 'underline', 'strikethrough', '|',
      'ul', 'ol', '|', 'outdent', 'indent', '|', 'link', 'table', 'hr', '|',
      { name: 'uploadImage', tooltip: 'Insert image', icon: 'image', exec: () => bodyFileRef.current?.click() },
      '|', 'undo', 'redo', '|', 'eraser', 'source', 'fullsize',
    ],
    controls: { paragraph: { list: { p: 'Paragraph', h2: 'Heading 2', h3: 'Heading 3', h4: 'Heading 4', blockquote: 'Quote' } } },
    removeButtons: ['about'],
  }), []);

  const save = async (status: 'draft' | 'published') => {
    setBusy(true); setMsg(null);
    // Read the HTML straight from the editor at click time. In Source mode the visible textarea is the
    // truth (its change events can lag behind a quick click on Publish).
    const mirror = wrapRef.current?.querySelector<HTMLTextAreaElement>('textarea.jodit-source__mirror');
    const inst = editorRef.current as unknown as { value?: unknown } | null;
    const fromEditor = mirror && mirror.offsetParent !== null ? mirror.value : typeof inst?.value === 'string' ? inst.value : null;
    const body = {
      ...f, content: fromEditor ?? liveContent.current ?? f.content, status,
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
      publishedAt: f.publishedAt ? new Date(f.publishedAt).toISOString() : null,
    };
    try {
      const r = isNew ? await api.createPost(body) : await api.updatePost(id!, body);
      setSaved(r.post); setF(fromPost(r.post)); liveContent.current = null; setDirty(false);
      const st = postState(r.post);
      setMsg(null);
      toast('success', status === 'draft' ? 'Draft saved.' : st === 'scheduled' ? 'Scheduled. It will go live at the chosen time.' : 'Published. The post is live.');
      nav('/admin/posts');
    } catch (e) {
      const m = e instanceof AdminApiError ? e.message : 'Could not save.';
      setMsg({ k: 'error', t: m }); toast('error', m);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!saved) return;
    try { await api.deletePost(saved._id); setDirty(false); toast('success', 'Post deleted.'); nav('/admin/posts'); }
    catch (e) { toast('error', (e as Error).message); setAskDelete(false); }
  };

  if (!loaded) return msg ? <Alert kind="error">{msg.t}</Alert> : <DashSkeleton />;
  const state = saved ? postState(saved) : 'draft';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/admin/posts" className="text-xs font-bold text-[#5C3D2B] hover:underline">← Posts</Link>
          <h1 className="font-cinzel text-2xl font-bold text-[#1C1917]">{isNew ? 'New post' : 'Edit post'}</h1>
          {saved && <StatusBadge state={state} />}
          {dirty && <span className="text-[11px] font-semibold text-[#8E6144] flex items-center gap-1"><i className="w-1.5 h-1.5 rounded-full bg-[#8E6144] animate-pulse" />Unsaved changes</span>}
        </div>
        {saved && state === 'live' && <a href={`/blog/${saved.slug}`} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-[#31432B] underline">View live ↗</a>}
      </div>
      {msg && <Alert kind={msg.k}>{msg.t}</Alert>}

      <div className="grid lg:grid-cols-[1fr_340px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          <Panel>
            <div className="space-y-4">
              <Field label="Title" htmlFor="e-title" hint={`${f.title.length}/${BLOG_LIMITS.title}`}>
                <input id="e-title" className={`${inputCls} text-base font-semibold`} maxLength={BLOG_LIMITS.title} value={f.title} onChange={(e) => { onTitle(e.target.value); setDirty(true); }} placeholder="e.g. How Much Does It Cost to Build a House in Dehradun?" />
              </Field>
              <Field label="Slug (URL)" htmlFor="e-slug" hint={<>Created automatically from the title. Link: <b>{SITE_URL.replace('https://', '')}/blog/{f.slug || '…'}</b></>}>
                <input id="e-slug" className={inputCls} value={f.slug} maxLength={BLOG_LIMITS.slug} onChange={(e) => { setSlugTouched(true); set('slug', slugify(e.target.value)); }} placeholder="auto-generated" />
              </Field>
              <Field label="Short summary" htmlFor="e-ex" hint={`${f.excerpt.length}/${BLOG_LIMITS.excerpt} — shown on the blog list. Leave empty to use the first lines of the post.`}>
                <textarea id="e-ex" rows={3} className={inputCls} maxLength={BLOG_LIMITS.excerpt} value={f.excerpt} onChange={(e) => set('excerpt', e.target.value)} />
              </Field>
            </div>
          </Panel>

          <Panel title="Content" action={<span className="text-[11px] text-neutral-500">{words} words · {mins} min read</span>}>
            <div ref={wrapRef} className="jodit-wrap rounded-lg overflow-hidden border border-[#D5BAA6]">
              <Suspense fallback={<Skeleton className="h-[420px]" />}>
                <JoditEditor
                  ref={editorRef as never}
                  value={f.content}
                  config={config as never}
                  onChange={(v: string) => { liveContent.current = v; }}
                  onBlur={(v: string) => { liveContent.current = v; if (v !== f.content) set('content', v); }}
                />
              </Suspense>
            </div>
            <input ref={bodyFileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onBodyImage(e.target.files?.[0])} />
            <p className="text-[11px] text-neutral-500 mt-2">Tip: use Heading 2 for sections and Heading 3 for sub-sections. Use the image button to upload pictures.</p>
          </Panel>

          <Panel title="SEO & search preview">
            <div className="space-y-4">
              <div className="rounded-lg border border-[#E6DFD5] bg-white p-4">
                <p className="text-[11px] text-neutral-500 truncate">{SITE_URL.replace('https://', '')} › blog › {f.slug || '…'}</p>
                <p className="text-[#1a0dab] text-lg leading-snug line-clamp-1">{shownTitle}</p>
                <p className="text-sm text-neutral-600 line-clamp-2">{shownDesc}</p>
              </div>
              <Field label="SEO title (optional)" htmlFor="e-mt" hint={`${f.metaTitle.length}/${BLOG_LIMITS.metaTitle}`}>
                <input id="e-mt" className={inputCls} maxLength={BLOG_LIMITS.metaTitle} value={f.metaTitle} onChange={(e) => set('metaTitle', e.target.value)} />
              </Field>
              <Field label="Meta description (optional)" htmlFor="e-md" hint={`${f.metaDescription.length}/${BLOG_LIMITS.metaDescription}`}>
                <textarea id="e-md" rows={2} className={inputCls} maxLength={BLOG_LIMITS.metaDescription} value={f.metaDescription} onChange={(e) => set('metaDescription', e.target.value)} />
              </Field>
              <ul className="grid sm:grid-cols-2 gap-1.5 text-xs">
                {checks.map((c) => <li key={c.t} className={c.ok ? 'text-[#31432B]' : 'text-neutral-500'}>{c.ok ? '✓' : '○'} {c.t}</li>)}
              </ul>
            </div>
          </Panel>
        </div>

        <div className="space-y-6 lg:sticky lg:top-20">
          <Panel title="Publish">
            <div className="space-y-4">
              <Field label="Publish date" htmlFor="e-date" hint="Leave empty to publish now. A future date schedules the post.">
                <input id="e-date" type="datetime-local" className={inputCls} value={f.publishedAt} onChange={(e) => set('publishedAt', e.target.value)} />
              </Field>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.featured} onChange={(e) => set('featured', e.target.checked)} className="accent-[#31432B]" />Feature at the top of the blog</label>
              <div className="flex flex-col gap-2 pt-1">
                <SubmitButton busy={busy} disabled={uploading} onClick={() => save('published')} className="btn-olive-sleek py-2.5 text-sm">{busy ? 'Saving…' : state === 'draft' ? 'Publish' : 'Update published post'}</SubmitButton>
                <button type="button" disabled={busy || uploading} onClick={() => save('draft')} className="btn-brown-outline py-2.5 text-sm disabled:opacity-60">{state === 'draft' ? 'Save draft' : 'Unpublish (save as draft)'}</button>
                {saved && <button type="button" onClick={() => setAskDelete(true)} className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-red-700 hover:underline pt-1"><Trash2 className="w-3.5 h-3.5" />Delete post</button>}
              </div>
            </div>
          </Panel>

          <Panel title="Cover image">
            <div className="space-y-3">
              {f.coverImage ? <img src={f.coverImage} alt="" className="w-full aspect-[16/9] object-cover rounded-lg border border-[#E6DFD5]" /> : (
                <div className="w-full aspect-[16/9] rounded-lg border-2 border-dashed border-[#D5BAA6] flex items-center justify-center text-xs text-neutral-500 bg-[#FAF8F5]">No image yet</div>
              )}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => onCover(e.target.files?.[0])} />
              <div className="flex gap-2">
                <button type="button" disabled={uploading} onClick={() => fileRef.current?.click()} className="btn-olive-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-60"><ImagePlus className="w-3.5 h-3.5" />{uploading ? 'Uploading…' : f.coverImage ? 'Replace' : 'Upload'}</button>
                {f.coverImage && <button type="button" onClick={() => { set('coverImage', ''); }} className="text-xs text-red-700 hover:underline">Remove</button>}
              </div>
              <Field label="Alt text" htmlFor="e-alt" hint="Describe the picture (helps SEO and accessibility)."><input id="e-alt" className={inputCls} maxLength={BLOG_LIMITS.coverAlt} value={f.coverAlt} onChange={(e) => set('coverAlt', e.target.value)} /></Field>
            </div>
          </Panel>

          <Panel title="Details">
            <div className="space-y-4">
              <Field label="Category" htmlFor="e-cat"><select id="e-cat" className={inputCls} value={f.category} onChange={(e) => set('category', e.target.value)}>{BLOG_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <Field label="Tags" htmlFor="e-tags" hint="Comma separated, up to 8."><input id="e-tags" className={inputCls} value={f.tags} onChange={(e) => set('tags', e.target.value)} placeholder="dehradun, cost, villa" /></Field>
              <Field label="Author" htmlFor="e-auth"><input id="e-auth" className={inputCls} maxLength={BLOG_LIMITS.author} value={f.author} onChange={(e) => set('author', e.target.value)} /></Field>
            </div>
          </Panel>
        </div>
      </div>
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-[#E6DFD5] px-4 py-3 flex gap-2">
        <button type="button" disabled={busy || uploading} onClick={() => save('draft')} className="btn-brown-outline flex-1 py-2.5 text-xs disabled:opacity-60">Save draft</button>
        <button type="button" disabled={busy || uploading} onClick={() => save('published')} className="btn-olive-sleek flex-1 py-2.5 text-xs disabled:opacity-60">{busy ? 'Saving…' : 'Publish'}</button>
      </div>
      <div className="lg:hidden h-16" aria-hidden="true" />
      <ConfirmDialog open={askDelete} danger title="Delete this post?" confirmLabel="Delete" onConfirm={remove} onCancel={() => setAskDelete(false)}
        body={<>“{saved?.title}” will be removed permanently. This cannot be undone.</>} />
    </div>
  );
}
