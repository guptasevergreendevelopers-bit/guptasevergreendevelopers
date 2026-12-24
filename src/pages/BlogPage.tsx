import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Clock, Compass, Search } from 'lucide-react';
import { usePageSEO } from '../hooks/usePageSEO';
import { BLOG_CATEGORIES, formatBlogDate } from '../lib/blogUtils';
import { clearInjected, fetchPosts, readInjected, type ListData, type PublicPost } from '../lib/blogApi';

const initial = (): ListData | null => {
  const d = readInjected();
  return d && d.kind === 'list' ? d : null;
};

export function BlogCard({ post }: { post: PublicPost }) {
  return (
    <article className="card-olive-brown flex flex-col bg-white overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 group">
      <Link to={`/blog/${post.slug}`} className="block relative h-52 overflow-hidden bg-[#162114]" aria-label={post.title}>
        {post.coverImage ? (
          <img
            src={post.coverImage}
            alt={post.coverAlt || post.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 filter brightness-95"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <img src="/images/ged_logo_mark.webp" alt="" className="w-20 h-20 opacity-80" />
          </div>
        )}
        <div className="absolute top-3 left-3 bg-[#121A10]/90 backdrop-blur-md px-3 py-1 rounded-full border border-[#537048]/50 text-[#D5BAA6] text-[10.5px] font-bold uppercase tracking-wider">
          {post.category}
        </div>
      </Link>
      <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          <div className="flex items-center gap-3 text-[11px] text-neutral-500 font-medium">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#5C3D2B]" />
              {post.readingMinutes} min read
            </span>
            <span>•</span>
            <time dateTime={post.publishedAt || undefined}>{formatBlogDate(post.publishedAt)}</time>
          </div>
          <h2 className="font-cinzel text-lg sm:text-xl font-bold text-[#1C1917] leading-snug group-hover:text-[#31432B] transition-colors">
            <Link to={`/blog/${post.slug}`}>{post.title}</Link>
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed line-clamp-3">{post.excerpt}</p>
        </div>
        <div className="pt-4 border-t border-[#E6DFD5] flex items-center justify-between">
          <span className="text-[11px] text-neutral-600 truncate max-w-[150px]">{post.author}</span>
          <Link
            to={`/blog/${post.slug}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#5C3D2B] hover:text-[#31432B] group-hover:translate-x-1 transition-all"
          >
            Read Post <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

export default function BlogPage() {
  const [sp, setSp] = useSearchParams();
  const category = sp.get('category') || '';
  const page = Math.max(1, Number(sp.get('page')) || 1);
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [data, setData] = useState<ListData | null>(() => (category || page > 1 ? null : initial()));
  const [state, setState] = useState<'loading' | 'ok' | 'error'>(data ? 'ok' : 'loading');

  usePageSEO({
    title: "Blog | Construction Tips, Costs & Approvals in Dehradun | Gupta's Evergreen",
    description:
      "Practical construction advice from Gupta's Evergreen Developers: building costs, materials, approvals and design ideas for homes in Dehradun and Uttarakhand.",
    canonicalPath: '/blog',
  });

  useEffect(() => {
    const t = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (data && !q && data.category === category && data.page === page) {
      clearInjected();
      return;
    }
    let live = true;
    setState('loading');
    fetchPosts({ page, category, q })
      .then((d) => { if (live) { setData(d); setState('ok'); } })
      .catch(() => { if (live) setState('error'); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, category, q]);

  const setCat = (c: string) => {
    const n = new URLSearchParams();
    if (c) n.set('category', c);
    setSp(n, { replace: false });
  };
  const go = (p: number) => {
    const n = new URLSearchParams(sp);
    if (p > 1) n.set('page', String(p)); else n.delete('page');
    setSp(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const posts = data?.posts || [];

  return (
    <div className="bg-[#FAF8F5] text-neutral-900 min-h-screen">
      <section className="relative py-8 sm:py-14 lg:py-18 bg-[#141C12] text-white border-b border-[#31432B]/60">
        <div className="container-custom relative z-10 text-center max-w-4xl mx-auto space-y-3 sm:space-y-4">
          <h1 className="font-cinzel text-2xl sm:text-4xl lg:text-5xl font-extrabold text-white">
            THE GUPTA'S EVERGREEN <br />
            <span className="text-[#D5BAA6] border-b-2 border-[#8E6144] pb-1">BLOG</span>
          </h1>
          <div className="olive-brown-divider" />
          <p className="text-sm sm:text-base text-neutral-300 max-w-2xl mx-auto leading-relaxed">
            Straight-talk on building a home in Dehradun: what it costs, which materials last, how approvals work and what to ask your contractor.
          </p>
        </div>
      </section>

      <section className="py-8 bg-white border-b border-[#E6DFD5] sticky top-16 z-30 shadow-sm backdrop-blur-md bg-white/95">
        <div className="container-custom flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none">
            {['', ...BLOG_CATEGORIES].map((c) => (
              <button
                key={c || 'all'}
                type="button"
                onClick={() => setCat(c)}
                className={`px-4 py-2 rounded-full text-xs font-bold tracking-wide transition-all whitespace-nowrap ${
                  category === c
                    ? 'bg-[#31432B] text-white shadow-sm'
                    : 'bg-[#FAF8F5] text-neutral-700 hover:bg-[#E6ECE2] border border-[#D5BAA6]/60'
                }`}
              >
                {c || 'All'}
              </button>
            ))}
          </div>
          <div className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              placeholder="Search the blog..."
              aria-label="Search the blog"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 text-xs bg-[#FAF8F5] border border-[#D5BAA6] rounded-full focus:outline-none focus:border-[#31432B] transition-colors"
            />
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20">
        <div className="container-custom max-w-7xl">
          {state === 'error' ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-[#E6DFD5] max-w-lg mx-auto">
              <h3 className="font-cinzel text-lg font-bold text-neutral-800">Could not load posts</h3>
              <p className="text-xs text-neutral-500 mt-1">Please check your connection and try again.</p>
            </div>
          ) : state === 'loading' && !data ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8" aria-busy="true">
              {[0, 1, 2].map((i) => <div key={i} className="h-96 rounded-2xl bg-[#EFEAE1] animate-pulse" />)}
            </div>
          ) : posts.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-[#E6DFD5] max-w-lg mx-auto">
              <Compass className="w-12 h-12 text-[#5C3D2B] mx-auto mb-3 opacity-60" />
              <h3 className="font-cinzel text-lg font-bold text-neutral-800">No posts yet</h3>
              <p className="text-xs text-neutral-500 mt-1">
                {q || category ? 'Nothing matches this filter.' : 'New posts are on the way. Meanwhile, see our construction guides.'}
              </p>
              <Link to="/articles" className="inline-block mt-4 px-4 py-2 bg-[#31432B] text-white text-xs font-bold rounded-lg">
                Read Guides
              </Link>
            </div>
          ) : (
            <>
              <div className={`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 transition-opacity ${state === 'loading' ? 'opacity-60' : ''}`}>
                {posts.map((p) => <BlogCard key={p._id} post={p} />)}
              </div>
              {data && data.pages > 1 && (
                <nav className="mt-12 flex items-center justify-center gap-3" aria-label="Pagination">
                  <button type="button" disabled={page <= 1} onClick={() => go(page - 1)} className="btn-olive-outline px-4 py-2 text-xs disabled:opacity-40">Previous</button>
                  <span className="text-xs font-semibold text-neutral-600">Page {page} of {data.pages}</span>
                  <button type="button" disabled={page >= data.pages} onClick={() => go(page + 1)} className="btn-olive-outline px-4 py-2 text-xs disabled:opacity-40">Next</button>
                </nav>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
