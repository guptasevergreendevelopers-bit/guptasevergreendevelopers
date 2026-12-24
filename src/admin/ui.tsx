import { createContext, useCallback, useContext, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Check, Eye, EyeOff, Loader2, X } from 'lucide-react';
import { passwordChecks } from './api';

export const inputCls =
  'w-full px-3.5 py-2.5 text-sm bg-white border border-[#D5BAA6] rounded-lg focus:outline-none focus:border-[#31432B] focus:ring-2 focus:ring-[#31432B]/20 transition-all duration-150 hover:border-[#8E6144]/70 placeholder:text-neutral-400';

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-bold text-[#3D2A1E] uppercase tracking-wide">{label}</label>
      {children}
      {hint && <p className="text-[11px] text-neutral-500">{hint}</p>}
    </div>
  );
}

export function Panel({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`card-olive-brown bg-white p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 mb-4">
          {title && <h2 className="font-cinzel text-base font-bold text-[#1C1917]">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Alert({ kind, children }: { kind: 'error' | 'success' | 'info'; children: ReactNode }) {
  const map = {
    error: 'bg-red-50 border-red-200 text-red-800',
    success: 'bg-[#E6ECE2] border-[#537048]/40 text-[#243320]',
    info: 'bg-[#F6EFE8] border-[#D5BAA6] text-[#5C3D2B]',
  } as const;
  const Icon = kind === 'success' ? CheckCircle2 : AlertCircle;
  return (
    <div role={kind === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 border rounded-lg px-3.5 py-2.5 text-sm ${map[kind]}`}>
      <Icon className="w-4 h-4 mt-0.5 shrink-0" /><div>{children}</div>
    </div>
  );
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return <div className="py-16 text-center text-sm text-neutral-500" role="status">{label}…</div>;
}

export function CountUp({ value }: { value: number }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduce || value === 0) { setN(value); return; }
    let raf = 0; const t0 = performance.now(); const dur = 700;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setN(Math.round(value * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <>{n.toLocaleString('en-IN')}</>;
}

export function Spark({ data }: { data: number[] }) {
  if (data.length < 2) return null;
  const max = Math.max(1, ...data); const w = 100, h = 28;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - 2 - (v / max) * (h - 6)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-7 mt-3 opacity-80" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={pts} fill="none" stroke="#D5BAA6" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function StatCard({ label, value, sub, tone = 'olive', icon, spark }: { label: string; value: number | ReactNode; sub?: ReactNode; tone?: 'olive' | 'brown'; icon?: ReactNode; spark?: number[] }) {
  return (
    <div className={`adm-lift rounded-2xl p-5 border ${tone === 'olive' ? 'bg-gradient-to-br from-[#31432B] to-[#243320] border-[#537048]' : 'bg-gradient-to-br from-[#5C3D2B] to-[#46301F] border-[#8E6144]'} text-white`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] uppercase tracking-wider text-[#D5BAA6] font-bold">{label}</p>
        {icon && <span className="text-[#D5BAA6]/80" aria-hidden="true">{icon}</span>}
      </div>
      <p className="mt-2 font-cinzel text-3xl font-extrabold tabular-nums text-white">{typeof value === 'number' ? <CountUp value={value} /> : value}</p>
      {sub && <p className="mt-1 text-xs text-white/70">{sub}</p>}
      {spark && <Spark data={spark} />}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`adm-skel rounded-lg ${className}`} aria-hidden="true" />;
}

export function DashSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Loading">
      <Skeleton className="h-8 w-48" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div>
      <Skeleton className="h-64 rounded-2xl" />
      <div className="grid lg:grid-cols-2 gap-6"><Skeleton className="h-52 rounded-2xl" /><Skeleton className="h-52 rounded-2xl" /></div>
    </div>
  );
}

export function StrengthBar({ value }: { value: string }) {
  const score = passwordChecks(value).filter((c) => c.ok).length;
  const label = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'][score];
  const color = ['bg-neutral-300', 'bg-red-500', 'bg-amber-500', 'bg-[#8E6144]', 'bg-[#537048]'][score];
  return (
    <div aria-live="polite">
      <div className="flex gap-1.5">{[1, 2, 3, 4].map((i) => <span key={i} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${score >= i ? color : 'bg-[#EAE4DA]'}`} />)}</div>
      <p className="text-[11px] text-neutral-500 mt-1">{value ? `Strength: ${label}` : 'Choose a strong password'}</p>
    </div>
  );
}

export function SubmitButton({ busy, children, className = 'btn-olive-sleek', ...rest }: { busy?: boolean; children: ReactNode; className?: string } & Omit<InputHTMLAttributes<HTMLButtonElement>, 'children' | 'className'>) {
  return (
    <button {...(rest as object)} type="submit" disabled={busy} className={`${className} inline-flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-wait`}>
      {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}{children}
    </button>
  );
}

// ---- toasts ----
type ToastItem = { id: number; kind: 'success' | 'error'; text: string };
const ToastCtx = createContext<(kind: 'success' | 'error', text: string) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const id = useRef(0);
  const push = useCallback((kind: 'success' | 'error', text: string) => {
    const n = ++id.current;
    setItems((l) => [...l.slice(-2), { id: n, kind, text }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.id !== n)), kind === 'error' ? 6000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 left-4 sm:left-auto z-[70] flex flex-col gap-2 items-end pointer-events-none" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`adm-toast pointer-events-auto flex items-start gap-2.5 max-w-sm w-full sm:w-auto rounded-xl px-4 py-3 text-sm shadow-xl border ${t.kind === 'success' ? 'bg-[#141C12] text-white border-[#537048]' : 'bg-red-50 text-red-800 border-red-200'}`}>
            {t.kind === 'success' ? <CheckCircle2 className="w-4 h-4 mt-0.5 text-[#8FBF7F] shrink-0" /> : <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

// ---- confirm dialog ----
export function ConfirmDialog({ open, title, body, confirmLabel = 'Confirm', danger, busy, onConfirm, onCancel }: {
  open: boolean; title: string; body?: ReactNode; confirmLabel?: string; danger?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-[#141C12]/60 backdrop-blur-sm" aria-label="Cancel" onClick={onCancel} tabIndex={-1} />
      <div className="adm-pop relative bg-white rounded-2xl border border-[#D5BAA6] shadow-2xl w-full max-w-sm p-6 space-y-3">
        <h2 className="font-cinzel text-lg font-bold text-[#1C1917]">{title}</h2>
        {body && <div className="text-sm text-neutral-600">{body}</div>}
        <div className="flex justify-end gap-2 pt-2">
          <button ref={cancelRef} type="button" onClick={onCancel} className="btn-olive-outline px-4 py-2 text-xs">Cancel</button>
          <button type="button" disabled={busy} onClick={onConfirm} className={`px-4 py-2 text-xs font-bold rounded-full text-white disabled:opacity-60 ${danger ? 'bg-red-700 hover:bg-red-800' : 'bg-[#31432B] hover:bg-[#243320]'}`}>{busy ? 'Please wait…' : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

export function StatusBadge({ state }: { state: string }) {
  const m: Record<string, string> = {
    live: 'bg-[#E6ECE2] text-[#243320] border-[#537048]/40',
    draft: 'bg-neutral-100 text-neutral-600 border-neutral-300',
    scheduled: 'bg-[#F6EFE8] text-[#5C3D2B] border-[#D5BAA6]',
  };
  return <span className={`inline-block px-2.5 py-0.5 rounded-full border text-[10.5px] font-bold uppercase tracking-wide ${m[state] || m.draft}`}>{state === 'live' ? 'Published' : state}</span>;
}

export function PasswordChecklist({ value }: { value: string }) {
  return (
    <ul className="grid sm:grid-cols-2 gap-x-4 gap-y-1 text-[11.5px]" aria-label="Password requirements">
      {passwordChecks(value).map((c) => (
        <li key={c.label} className={`flex items-center gap-1.5 ${c.ok ? 'text-[#31432B]' : 'text-neutral-500'}`}>
          {c.ok ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5 opacity-50" />}{c.label}
        </li>
      ))}
    </ul>
  );
}

export function useTitle(t: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = `${t} | Admin`;
    return () => { document.title = prev; };
  }, [t]);
}

export const fmtDateTime = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
export const num = (n: number) => n.toLocaleString('en-IN');

/** Password box with a show/hide (eye) button. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className={`${inputCls} pr-11 ${props.className || ''}`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 text-neutral-500 hover:text-[#31432B] rounded-md"
      >
        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}
