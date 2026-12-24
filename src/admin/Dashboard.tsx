import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, BarChart3, ExternalLink, Eye, FilePlus2, FileText, Minus, Users } from 'lucide-react';
import { api, type Stats } from './api';
import { TrafficChart, RankList } from './charts';
import { Alert, DashSkeleton, Panel, StatCard, StatusBadge, fmtDateTime, num, useTitle } from './ui';
import { useAuth } from './AdminApp';
import { postState } from '../lib/blogUtils';

const greeting = () => {
  const h = Number(new Date().toLocaleString('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hour12: false }));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export default function Dashboard() {
  useTitle('Dashboard');
  const { admin } = useAuth();
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.stats(30).then(setS).catch((e: Error) => setErr(e.message)); }, []);
  if (err) return <Alert kind="error">{err}</Alert>;
  if (!s) return <DashSkeleton />;
  const diff = s.today.visitors - s.yesterday.visitors;
  const Trend = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  const first = admin.name.split(' ')[0];
  const visitorsSpark = s.series.slice(-14).map((d) => d.visitors);
  const viewsSpark = s.series.slice(-14).map((d) => d.views);
  const actions = [
    { to: '/admin/posts/new', icon: FilePlus2, t: 'Write a post', d: 'Start a new article' },
    { to: '/admin/posts', icon: FileText, t: 'Manage posts', d: `${s.blogs.total} total, ${s.blogs.draft} drafts` },
    { to: '/admin/visitors', icon: BarChart3, t: 'See visitors', d: 'Traffic, sources, devices' },
  ];
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold text-[#1C1917]">{greeting()}, {first}</h1>
          <p className="text-sm text-neutral-600 mt-1">Here is how your website and blog are doing.</p>
        </div>
        <a href="/blog" target="_blank" rel="noopener noreferrer" className="btn-brown-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs"><ExternalLink className="w-3.5 h-3.5" />View blog</a>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Visitors today" icon={<Users className="w-4 h-4" />} value={s.today.visitors}
          sub={<span className="inline-flex items-center gap-1"><Trend className="w-3.5 h-3.5" />{diff >= 0 ? '+' : ''}{diff} vs yesterday</span>} spark={visitorsSpark} />
        <StatCard label="Visitors · 30 days" icon={<BarChart3 className="w-4 h-4" />} value={s.totals.visitors} sub={`${num(s.totals.views)} page views`} spark={viewsSpark} />
        <StatCard tone="brown" label="Blog posts" icon={<FileText className="w-4 h-4" />} value={s.blogs.total}
          sub={`${s.blogs.live} published · ${s.blogs.draft} drafts${s.blogs.scheduled ? ` · ${s.blogs.scheduled} scheduled` : ''}`} />
        <StatCard tone="brown" label="Blog views" icon={<Eye className="w-4 h-4" />} value={s.blogs.views} sub="all time" />
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        {actions.map((a) => (
          <Link key={a.to} to={a.to} className="adm-lift group flex items-center gap-3 bg-white border border-[#E6DFD5] rounded-xl p-4 hover:border-[#537048]">
            <span className="w-10 h-10 rounded-lg bg-[#E6ECE2] text-[#31432B] flex items-center justify-center group-hover:bg-[#31432B] group-hover:text-white transition-colors"><a.icon className="w-5 h-5" /></span>
            <span><b className="block text-sm text-[#1C1917]">{a.t}</b><span className="text-xs text-neutral-500">{a.d}</span></span>
          </Link>
        ))}
      </div>

      <Panel title="Traffic — last 30 days"><TrafficChart data={s.series} /></Panel>
      <div className="grid lg:grid-cols-2 gap-6">
        <Panel title="Most read posts" action={<Link to="/admin/posts" className="text-xs font-bold text-[#5C3D2B] hover:underline">All posts</Link>}>
          {s.topPosts.filter((p) => p.views > 0).length === 0 ? <p className="text-sm text-neutral-500">No post views yet. Views appear once people read your posts.</p> : (
            <ol className="space-y-1">{s.topPosts.filter((p) => p.views > 0).map((p, i) => (
              <li key={p._id}><Link className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-[#FAF8F5] transition-colors text-sm" to={`/admin/posts/${p._id}`}>
                <span className="w-6 h-6 rounded-full bg-[#E6ECE2] text-[#31432B] text-[11px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                <span className="truncate flex-1">{p.title}</span><b className="text-[#31432B] tabular-nums">{num(p.views)}</b>
              </Link></li>
            ))}</ol>
          )}
        </Panel>
        <Panel title="Recent activity">
          {s.recentPosts.length === 0 ? <p className="text-sm text-neutral-500">No posts yet. <Link to="/admin/posts/new" className="font-bold text-[#5C3D2B] underline">Write the first one</Link>.</p> : (
            <ul className="space-y-1">{s.recentPosts.map((p) => (
              <li key={p._id}><Link to={`/admin/posts/${p._id}`} className="flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-[#FAF8F5] transition-colors text-sm">
                <span className="min-w-0"><b className="block truncate font-semibold">{p.title}</b><span className="text-[11px] text-neutral-500">Updated {fmtDateTime(p.updatedAt)}</span></span>
                <StatusBadge state={postState({ status: p.status as 'draft' | 'published', publishedAt: p.publishedAt })} />
              </Link></li>
            ))}</ul>
          )}
        </Panel>
        <Panel title="Top pages"><RankList rows={s.topPages.slice(0, 6)} /></Panel>
        <Panel title="Where visitors come from"><RankList rows={s.referrers} empty="Mostly direct visits so far" /></Panel>
      </div>
    </div>
  );
}
