import { useState } from 'react';

type Pt = { day: string; views: number; visitors: number };

/** Dependency-free SVG chart: bars for page views, line for unique visitors. */
export function TrafficChart({ data }: { data: Pt[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 220, pl = 34, pr = 8, pt = 12, pb = 24;
  const max = Math.max(4, ...data.map((d) => d.views));
  const niceMax = Math.ceil(max / 4) * 4;
  const bw = (W - pl - pr) / data.length;
  const y = (v: number) => pt + (H - pt - pb) * (1 - v / niceMax);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${pl + bw * i + bw / 2},${y(d.visitors)}`).join(' ');
  const labelEvery = data.length > 40 ? 10 : data.length > 14 ? 5 : 1;
  const h = hover !== null ? data[hover] : null;
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Page views and visitors per day">
        {[0, 1, 2, 3, 4].map((t) => {
          const v = (niceMax / 4) * t;
          return (
            <g key={t}>
              <line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="#E6DFD5" strokeWidth="1" />
              <text x={pl - 6} y={y(v) + 3} textAnchor="end" fontSize="10" fill="#78716C">{v}</text>
            </g>
          );
        })}
        {data.map((d, i) => (
          <g key={d.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            <rect x={pl + bw * i} y={pt} width={bw} height={H - pt - pb} fill="transparent" />
            <rect x={pl + bw * i + bw * 0.18} y={y(d.views)} width={bw * 0.64} height={Math.max(0, H - pb - y(d.views))} rx="2" fill={hover === i ? '#5C3D2B' : '#D5BAA6'} />
            {i % labelEvery === 0 && (
              <text x={pl + bw * i + bw / 2} y={H - 8} textAnchor="middle" fontSize="9.5" fill="#78716C">{d.day.slice(5).replace('-', '/')}</text>
            )}
          </g>
        ))}
        <path d={line} fill="none" stroke="#31432B" strokeWidth="2" strokeLinejoin="round" />
        {data.length <= 31 && data.map((d, i) => <circle key={d.day} cx={pl + bw * i + bw / 2} cy={y(d.visitors)} r="2.5" fill="#31432B" />)}
      </svg>
      <div className="flex items-center gap-4 text-[11px] text-neutral-600 mt-1">
        <span className="flex items-center gap-1.5"><i className="w-3 h-3 rounded-sm bg-[#D5BAA6] inline-block" />Page views</span>
        <span className="flex items-center gap-1.5"><i className="w-3 h-0.5 bg-[#31432B] inline-block" />Visitors</span>
        {h && <span className="ml-auto font-semibold text-[#3D2A1E]">{h.day}: {h.views} views · {h.visitors} visitors</span>}
      </div>
    </div>
  );
}

export function RankList({ rows, empty = 'No data yet', label }: { rows: { key: string; views: number }[]; empty?: string; label?: (k: string) => string }) {
  if (!rows.length) return <p className="text-sm text-neutral-500">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.views));
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => (
        <li key={r.key} className="text-sm">
          <div className="flex justify-between gap-3">
            <span className="truncate text-neutral-800" title={r.key}>{label ? label(r.key) : r.key}</span>
            <span className="font-semibold text-[#31432B] tabular-nums">{r.views.toLocaleString('en-IN')}</span>
          </div>
          <div className="h-1.5 rounded-full bg-[#EFEAE1] mt-1"><div className="h-full rounded-full bg-[#537048]" style={{ width: `${(r.views / max) * 100}%` }} /></div>
        </li>
      ))}
    </ul>
  );
}
