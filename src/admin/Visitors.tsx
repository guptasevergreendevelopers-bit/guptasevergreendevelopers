import { useEffect, useState } from 'react';
import { api, type Stats } from './api';
import { RankList, TrafficChart } from './charts';
import { Alert, DashSkeleton, Panel, StatCard, num, useTitle } from './ui';

const regions = typeof Intl !== 'undefined' && 'DisplayNames' in Intl ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
const country = (k: string) => { try { return regions?.of(k) || k; } catch { return k; } };

export default function Visitors() {
  useTitle('Visitors');
  const [range, setRange] = useState(30);
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    let live = true; setS(null); setErr('');
    api.stats(range).then((r) => live && setS(r)).catch((e: Error) => live && setErr(e.message));
    return () => { live = false; };
  }, [range]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="font-cinzel text-2xl font-bold text-[#1C1917]">Visitors</h1><p className="text-sm text-neutral-600">Privacy-friendly, cookie-free statistics (times in IST).</p></div>
        <div className="inline-flex rounded-lg border border-[#D5BAA6] overflow-hidden bg-white" role="group" aria-label="Date range">
          {[7, 30, 90].map((r) => (
            <button key={r} type="button" onClick={() => setRange(r)} aria-pressed={range === r} className={`px-4 py-2 text-xs font-bold transition-colors ${range === r ? 'bg-[#31432B] text-white' : 'text-neutral-700 hover:bg-[#FAF8F5]'}`}>{r} days</button>
          ))}
        </div>
      </div>
      {err && <Alert kind="error">{err}</Alert>}
      {!s && !err && <DashSkeleton />}
      {s && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Today" value={s.today.visitors} sub={`${num(s.today.views)} views`} />
            <StatCard label="Yesterday" value={s.yesterday.visitors} sub={`${num(s.yesterday.views)} views`} />
            <StatCard tone="brown" label={`Visitors · ${range}d`} value={s.totals.visitors} />
            <StatCard tone="brown" label={`Page views · ${range}d`} value={s.totals.views} />
          </div>
          <Panel title="Daily traffic"><TrafficChart data={s.series} /></Panel>
          <div className="grid lg:grid-cols-2 gap-6">
            <Panel title="Top pages"><RankList rows={s.topPages} /></Panel>
            <Panel title="Referrers"><RankList rows={s.referrers} empty="No referrers yet — mostly direct visits" /></Panel>
            <Panel title="Countries"><RankList rows={s.countries} label={country} empty="Country data appears once deployed on Vercel" /></Panel>
            <Panel title="Devices"><RankList rows={s.devices} label={(k) => k[0].toUpperCase() + k.slice(1)} /></Panel>
          </div>
          <p className="text-xs text-neutral-500">“Visitors” are unique per day. Bots and your own admin visits are excluded.</p>
        </>
      )}
    </div>
  );
}
