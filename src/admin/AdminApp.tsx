import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, ExternalLink, FileText, LayoutDashboard, LogOut, Menu, Plus, UserCog, X } from 'lucide-react';
import { api, AdminApiError, type AdminUser } from './api';
import { DashSkeleton, ToastProvider } from './ui';

const Login = lazy(() => import('./Login'));
const Dashboard = lazy(() => import('./Dashboard'));
const Posts = lazy(() => import('./Posts'));
const PostEditor = lazy(() => import('./PostEditor'));
const Visitors = lazy(() => import('./Visitors'));
const Profile = lazy(() => import('./Profile'));

type Auth = { admin: AdminUser; setAdmin: (a: AdminUser) => void; logout: () => Promise<void> };
const Ctx = createContext<Auth | null>(null);
export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AdminApp');
  return v;
};

function Shell() {
  const [admin, setAdmin] = useState<AdminUser | null>(null);
  const [state, setState] = useState<'loading' | 'out' | 'in' | 'error'>('loading');
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    let live = true;
    api.me()
      .then((r) => { if (live) { setAdmin(r.admin); setState('in'); try { localStorage.setItem('gee-no-track', '1'); } catch { /* ignore */ } } })
      .catch((e) => { if (live) setState(e instanceof AdminApiError && e.status === 503 ? 'error' : 'out'); });
    return () => { live = false; };
  }, []);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* ignore */ }
    setAdmin(null); setState('out'); nav('/admin/login');
  }, [nav]);

  if (state === 'loading') return <div className="min-h-screen bg-[#F3EFE8] p-8"><DashSkeleton /></div>;
  if (state === 'error') {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <div className="max-w-md text-center space-y-2">
          <h1 className="font-cinzel text-xl font-bold">Admin is not set up yet</h1>
          <p className="text-sm text-neutral-600">The database is not connected. Add <code>MONGODB_URI</code> and the admin variables, then redeploy. See BACKEND.md.</p>
        </div>
      </div>
    );
  }
  if (state === 'out' || !admin) {
    if (/^\/admin\/(login|forgot)\/?$/.test(loc.pathname)) {
      return (
        <Suspense fallback={<div className="min-h-screen bg-[#FAF8F5]" />}>
          <Login onLoggedIn={(a) => { try { localStorage.setItem('gee-no-track', '1'); } catch { /* ignore */ } setAdmin(a); setState('in'); nav(a.mustChangePassword ? '/admin/profile' : '/admin'); }} />
        </Suspense>
      );
    }
    return <Navigate to="/admin/login" replace />;
  }
  return (
    <Ctx.Provider value={{ admin, setAdmin, logout }}>
      <ToastProvider><Layout /></ToastProvider>
    </Ctx.Provider>
  );
}

const links = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/posts', label: 'Blog posts', icon: FileText },
  { to: '/admin/visitors', label: 'Visitors', icon: BarChart3 },
  { to: '/admin/profile', label: 'Profile & password', icon: UserCog },
];

function Layout() {
  const { admin, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname]);

  if (admin.mustChangePassword && loc.pathname !== '/admin/profile') return <Navigate to="/admin/profile" replace />;

  const locked = admin.mustChangePassword;
  const nav = (
    <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Admin">
      {links.map((l) =>
        locked && l.to !== '/admin/profile' ? (
          <span key={l.to} aria-disabled="true" title="Set a new password first" className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold text-[#D5BAA6]/40 cursor-not-allowed border-l-2 border-transparent">
            <l.icon className="w-4 h-4" />{l.label}
          </span>
        ) : (
          <NavLink
            key={l.to} to={l.to} end={l.end}
            className={({ isActive }) => `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ${isActive ? 'bg-[#31432B] text-white shadow-inner border-l-2 border-[#D5BAA6]' : 'text-[#D5BAA6] hover:bg-white/5 hover:text-white hover:translate-x-0.5 border-l-2 border-transparent'}`}
          ><l.icon className="w-4 h-4" />{l.label}</NavLink>
        ),
      )}
    </nav>
  );
  const brand = (
    <div className="px-5 py-5 flex items-center gap-3 border-b border-white/10">
      <span className="w-10 h-10 rounded-lg bg-white flex items-center justify-center"><img src="/images/ged_logo_mark.webp" alt="" className="w-8 h-8 object-contain" /></span>
      <div><p className="font-cinzel text-sm font-bold text-white leading-tight">Gupta's Evergreen</p><p className="text-[10.5px] text-[#D5BAA6] tracking-wider uppercase">Admin panel</p></div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F3EFE8] text-neutral-900 flex">
      <aside className="hidden lg:flex w-64 shrink-0 flex-col bg-[#141C12] sticky top-0 h-screen">
        {brand}{nav}
        <div className="p-4 border-t border-white/10 space-y-2">
          <Link to="/" target="_blank" className="flex items-center gap-2 text-xs text-[#D5BAA6] hover:text-white"><ExternalLink className="w-3.5 h-3.5" />View website</Link>
          <button type="button" onClick={logout} className="flex items-center gap-2 text-xs text-[#D5BAA6] hover:text-white"><LogOut className="w-3.5 h-3.5" />Sign out</button>
        </div>
      </aside>

      {open && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="w-64 bg-[#141C12] flex flex-col">
            {brand}{nav}
            <button type="button" onClick={logout} className="m-4 flex items-center gap-2 text-xs text-[#D5BAA6]"><LogOut className="w-3.5 h-3.5" />Sign out</button>
          </div>
          <button type="button" className="flex-1 bg-black/50" aria-label="Close menu" onClick={() => setOpen(false)} />
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-[#E6DFD5] flex items-center justify-between px-4 sm:px-6 sticky top-0 z-30">
          <button type="button" className="lg:hidden p-2 -ml-2" aria-label="Open menu" onClick={() => setOpen(true)}>{open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}</button>
          <span className="hidden lg:flex items-center gap-2.5 text-xs text-neutral-500">
            <span className="w-8 h-8 rounded-full bg-[#31432B] text-[#D5BAA6] flex items-center justify-center font-bold text-sm" aria-hidden="true">{(admin.name || 'A')[0].toUpperCase()}</span>
            <span><b className="block text-neutral-800 text-[13px] leading-tight">{admin.name}</b>{admin.email}</span>
          </span>
          <span className="lg:hidden font-cinzel text-sm font-bold text-[#31432B]">Content Studio</span>
          {!locked && <Link to="/admin/posts/new" className="btn-olive-sleek px-4 py-2 text-xs inline-flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" />New post</Link>}
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          <Suspense fallback={<DashSkeleton />}><div key={loc.pathname} className="adm-rise"><Outlet /></div></Suspense>
        </main>
      </div>
    </div>
  );
}

export default function AdminApp() {
  // Rendered by <Site/> for every /admin/* URL, so these paths are absolute.
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/admin" element={<Dashboard />} />
        <Route path="/admin/posts" element={<Posts />} />
        <Route path="/admin/posts/new" element={<PostEditor />} />
        <Route path="/admin/posts/:id" element={<PostEditor />} />
        <Route path="/admin/visitors" element={<Visitors />} />
        <Route path="/admin/profile" element={<Profile />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}
