import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, Clock, Link2, MessageCircle, User } from 'lucide-react';
import { usePageSEO } from '../hooks/usePageSEO';
import { formatBlogDate } from '../lib/blogUtils';
import { clearInjected, fetchPost, readInjected, type PostData } from '../lib/blogApi';
import { BlogCard } from './BlogPage';

interface Props {
  onOpenConsultation: (topic?: string) => void;
}

export default function BlogPostPage({ onOpenConsultation }: Props) {
  const { slug = '' } = useParams();
  const [data, setData] = useState<PostData | null>(() => {
    const d = readInjected();
    return d && d.kind === 'post' && d.post.slug === slug ? d : null;
  });
  const [state, setState] = useState<'loading' | 'ok' | 'missing' | 'error'>(data ? 'ok' : 'loading');
  const [redirect, setRedirect] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (data && data.post.slug === slug) { clearInjected(); return; }
    let live = true;
    setState('loading'); setData(null); setRedirect('');
    fetchPost(slug)
      .then((r) => {
        if (!live) return;
        if (r.redirectTo) setRedirect(r.redirectTo);
        else { setData(r); setState('ok'); }
      })
      .catch((e: Error) => { if (live) setState(e.message === 'not-found' ? 'missing' : 'error'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const post = data?.post;
  usePageSEO({
    title: post ? post.metaTitle || `${post.title} | Gupta's Evergreen Developers` : 'Blog | Gupta\'s Evergreen Developers',
    description: post ? post.metaDescription || post.excerpt : 'Construction advice from Gupta\'s Evergreen Developers, Dehradun.',
    canonicalPath: `/blog/${slug}`,
    image: post?.coverImage || undefined,
  });

  // keep robots meta right for client-side 404s
  useEffect(() => {
    if (state !== 'missing') return;
    const m = document.createElement('meta');
    m.name = 'robots'; m.content = 'noindex';
    document.head.appendChild(m);
    return () => { m.remove(); };
  }, [state]);

  if (redirect) return <Navigate to={`/blog/${redirect}`} replace />;

  if (state === 'missing' || state === 'error') {
    return (
      <div className="bg-[#FAF8F5] min-h-[60vh] flex items-center">
        <div className="container-custom text-center max-w-lg mx-auto space-y-4 py-20">
          <h1 className="font-cinzel text-2xl font-bold text-[#1C1917]">{state === 'missing' ? 'Post not found' : 'Could not load this post'}</h1>
          <p className="text-sm text-neutral-600">{state === 'missing' ? 'This post may have moved or is no longer available.' : 'Please try again in a moment.'}</p>
          <Link to="/blog" className="btn-olive-sleek inline-flex px-5 py-2.5 text-sm">Back to Blog</Link>
        </div>
      </div>
    );
  }
  if (!post) return <div className="min-h-[60vh] bg-[#FAF8F5]" aria-busy="true" />;

  const url = `https://guptasevergreendevelopers.com/blog/${post.slug}`;
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* ignore */ }
  };

  return (
    <div className="bg-[#FAF8F5] text-neutral-900">
      <section className="relative py-10 sm:py-16 bg-[#141C12] text-white border-b border-[#31432B]/60">
        <div className="container-custom max-w-3xl mx-auto space-y-5">
          <Link to="/blog" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D5BAA6] hover:text-white transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" /> All posts
          </Link>
          <div className="inline-block bg-[#121A10]/90 px-3 py-1 rounded-full border border-[#537048]/50 text-[#D5BAA6] text-[10.5px] font-bold uppercase tracking-wider">
            {post.category}
          </div>
          <h1 className="font-cinzel text-2xl sm:text-4xl font-extrabold leading-tight text-white">{post.title}</h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-neutral-300">
            <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-[#D5BAA6]" />{post.author}</span>
            <span className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5 text-[#D5BAA6]" /><time dateTime={post.publishedAt || undefined}>{formatBlogDate(post.publishedAt)}</time></span>
            <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-[#D5BAA6]" />{post.readingMinutes} min read</span>
          </div>
        </div>
      </section>

      <article className="py-10 sm:py-14">
        <div className="container-custom max-w-3xl mx-auto">
          {post.coverImage && (
            <img
              src={post.coverImage}
              alt={post.coverAlt || post.title}
              className="w-full max-h-[420px] object-cover rounded-2xl border border-[#E6DFD5] shadow-sm mb-10"
              fetchPriority="high"
            />
          )}
          {/* Content is sanitised on the server (allow-list) before it is saved. */}
          <div className="blog-prose" dangerouslySetInnerHTML={{ __html: post.content }} />

          {post.tags.length > 0 && (
            <div className="mt-10 flex flex-wrap gap-2">
              {post.tags.map((t) => (
                <span key={t} className="px-3 py-1 rounded-full bg-white border border-[#D5BAA6]/70 text-[11px] font-semibold text-[#5C3D2B]">#{t}</span>
              ))}
            </div>
          )}

          <div className="mt-10 pt-6 border-t border-[#E6DFD5] flex flex-wrap items-center gap-3">
            <span className="text-xs font-bold text-neutral-600">Share:</span>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`${post.title} ${url}`)}`}
              target="_blank" rel="noopener noreferrer"
              className="btn-olive-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs"
            ><MessageCircle className="w-3.5 h-3.5" />WhatsApp</a>
            <button type="button" onClick={copy} className="btn-brown-outline inline-flex items-center gap-1.5 px-3 py-1.5 text-xs">
              <Link2 className="w-3.5 h-3.5" />{copied ? 'Copied' : 'Copy link'}
            </button>
          </div>

          <div className="mt-12 card-olive-brown p-7 bg-white text-center space-y-3">
            <h2 className="font-cinzel text-lg font-bold text-[#1C1917]">Planning to build in Dehradun?</h2>
            <p className="text-sm text-neutral-600">Talk to our engineers for a free site visit and a clear, itemised quotation.</p>
            <button type="button" onClick={() => onOpenConsultation(post.title)} className="btn-olive-sleek px-6 py-2.5 text-sm">
              Book a Free Consultation
            </button>
          </div>
        </div>
      </article>

      {data && data.related.length > 0 && (
        <section className="py-14 bg-white border-t border-[#E6DFD5]">
          <div className="container-custom max-w-6xl">
            <h2 className="font-cinzel text-xl sm:text-2xl font-bold text-[#1C1917] mb-8 text-center">Keep Reading</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {data.related.map((p) => <BlogCard key={p._id} post={p} />)}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
