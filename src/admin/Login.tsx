import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, BarChart3, FileText, Mail, Search, ShieldCheck, TriangleAlert } from 'lucide-react';
import { api, AdminApiError, type AdminUser } from './api';
import { Alert, Field, PasswordChecklist, PasswordInput, StrengthBar, SubmitButton, inputCls, useTitle } from './ui';

const perks = [
  { icon: FileText, t: 'Write & publish', d: 'Rich editor, drafts and scheduling' },
  { icon: Search, t: 'Built-in SEO', d: 'Google preview and a quick checklist' },
  { icon: BarChart3, t: 'Visitor insights', d: 'Private, cookie-free traffic stats' },
];

export default function Login({ onLoggedIn }: { onLoggedIn: (a: AdminUser) => void }) {
  useTitle('Sign in');
  const [mode, setMode] = useState<'login' | 'forgot' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [info, setInfo] = useState('');
  const [shake, setShake] = useState(0);
  const [caps, setCaps] = useState(false);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setErr('');
    try { await fn(); } catch (e) { setErr(e instanceof AdminApiError ? e.message : 'Something went wrong.'); setShake((n) => n + 1); } finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (mode === 'login') onLoggedIn((await api.login(email.trim(), password)).admin);
      else if (mode === 'forgot') { const r = await api.forgot(email.trim()); setInfo(r.message); setMode('reset'); setPassword(''); }
      else onLoggedIn((await api.reset(email.trim(), code.trim(), password)).admin);
    });
  };
  const keys = (e: KeyboardEvent) => setCaps(e.getModifierState?.('CapsLock') ?? false);
  const to = (m: typeof mode) => { setMode(m); setErr(''); if (m === 'login') setInfo(''); };

  const heading = mode === 'login' ? 'Welcome back' : mode === 'forgot' ? 'Reset your password' : 'Set a new password';
  const sub = mode === 'login' ? 'Sign in to manage your blog and see how your website is doing.' : mode === 'forgot' ? 'Enter the admin email and we will send a 6-digit code.' : 'Enter the code from your email and choose a new password.';

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-[#FAF8F5]">
      {/* brand panel */}
      <aside className="adm-login-bg relative hidden lg:flex flex-col justify-between p-12 text-white overflow-hidden">
        <div className="flex items-center gap-3">
          <span className="w-12 h-12 rounded-xl bg-white flex items-center justify-center shadow-lg"><img src="/images/ged_logo_mark.webp" alt="" className="w-10 h-10 object-contain" /></span>
          <div><p className="font-cinzel text-lg font-bold leading-tight text-white">Gupta's Evergreen</p><p className="text-[11px] tracking-[.2em] uppercase text-[#D5BAA6]">Developers LLP</p></div>
        </div>
        <div className="adm-rise max-w-md space-y-8">
          <div className="space-y-4">
            <h1 className="font-cinzel text-4xl font-extrabold leading-tight text-white">Content <span className="text-[#D5BAA6]">Studio</span></h1>
            <div className="olive-brown-divider !mx-0" />
            <p className="text-neutral-300 leading-relaxed">Everything you need to publish helpful construction content and grow your Dehradun audience.</p>
          </div>
          <ul className="space-y-4">
            {perks.map((p, i) => (
              <li key={p.t} className="adm-rise flex items-start gap-3" style={{ animationDelay: `${150 + i * 90}ms` }}>
                <span className="w-9 h-9 rounded-lg bg-white/10 border border-white/10 flex items-center justify-center shrink-0"><p.icon className="w-4 h-4 text-[#D5BAA6]" /></span>
                <span><b className="block text-sm">{p.t}</b><span className="text-xs text-neutral-400">{p.d}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-[11px] text-neutral-500 flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5" />Private area. Access is limited to the site admin.</p>
      </aside>

      {/* form */}
      <main className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden text-center mb-6">
            <span className="inline-flex w-14 h-14 rounded-xl bg-white border border-[#D5BAA6] items-center justify-center mb-2 shadow-sm"><img src="/images/ged_logo_mark.webp" alt="Gupta's Evergreen Developers" className="w-11 h-11 object-contain" /></span>
            <p className="font-cinzel text-sm font-bold text-[#31432B]">Content Studio</p>
          </div>
          <div className="adm-rise mb-6">
            <h2 className="font-cinzel text-2xl sm:text-3xl font-extrabold text-[#1C1917]">{heading}</h2>
            <p className="text-sm text-neutral-600 mt-1.5">{sub}</p>
          </div>
          <form key={shake} onSubmit={submit} noValidate className={`bg-white rounded-2xl border border-[#D5BAA6]/80 p-6 sm:p-7 space-y-4 shadow-[0_20px_50px_-25px_rgba(20,28,18,.35)] ${shake ? 'adm-shake' : ''}`}>
            {err && <Alert kind="error">{err}</Alert>}
            {info && mode === 'reset' && <Alert kind="info">{info}</Alert>}
            <Field label="Email" htmlFor="a-email">
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input id="a-email" type="email" autoFocus autoComplete="username" className={`${inputCls} pl-10`} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
              </div>
            </Field>
            {mode === 'reset' && (
              <Field label="6-digit code" htmlFor="a-code">
                <input id="a-code" inputMode="numeric" maxLength={6} autoComplete="one-time-code" className={`${inputCls} tracking-[.5em] text-center font-bold text-lg`} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="000000" required />
              </Field>
            )}
            {mode !== 'forgot' && (
              <Field label={mode === 'reset' ? 'New password' : 'Password'} htmlFor="a-pass">
                <PasswordInput id="a-pass" autoComplete={mode === 'reset' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} onKeyUp={keys} onKeyDown={keys} placeholder="••••••••••" required />
                {caps && <p className="flex items-center gap-1.5 text-[11.5px] text-amber-700 mt-1.5" role="status"><TriangleAlert className="w-3.5 h-3.5" />Caps Lock is on</p>}
              </Field>
            )}
            {mode === 'reset' && <><StrengthBar value={password} /><PasswordChecklist value={password} /></>}
            <SubmitButton busy={busy} className="btn-olive-sleek w-full py-3 text-sm">
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : mode === 'forgot' ? 'Send reset code' : 'Set new password'}
            </SubmitButton>
            <div className="flex items-center justify-between text-xs pt-1">
              {mode === 'login'
                ? <button type="button" className="font-semibold text-[#5C3D2B] hover:underline" onClick={() => to('forgot')}>Forgot password?</button>
                : <button type="button" className="inline-flex items-center gap-1 font-semibold text-[#5C3D2B] hover:underline" onClick={() => to('login')}><ArrowLeft className="w-3 h-3" />Back to sign in</button>}
              <Link to="/" className="text-neutral-500 hover:text-[#31432B] hover:underline">Back to website</Link>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
