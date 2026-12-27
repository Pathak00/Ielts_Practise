"use client";
import { useEffect, useMemo, useRef, useState } from "react";

export interface CompareSeries {
  key: string;
  name: string;
  color: string;
  /** One value per date; null before the skill's first test. */
  values: (number | null)[];
  /** Dates the skill was actually tested (dots); other points carry the level forward. */
  tested: boolean[];
  /** Change since the start, same figure as the skill card. */
  change: number | null;
}

const DAY = 86400000;

const fmt = (iso: string) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const band = (v: number) => v.toFixed(1);

/** Several skills on one band scale: crosshair tooltip, end labels, toggleable legend and a table view. */
export default function SkillCompareChart({ dates, series, target }: { dates: string[]; series: CompareSeries[]; target: number }) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // draw at the real pixel width so text stays readable on phones
  const [W, setW] = useState(720);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(300, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrow = W < 520;
  const H = narrow ? 240 : 300;
  const PAD = { l: 30, r: narrow ? 52 : 116, t: 16, b: 30 };
  const IW = W - PAD.l - PAD.r;
  const IH = H - PAD.t - PAD.b;

  const t = useMemo(() => dates.map((d) => Date.parse(d + "T00:00:00Z")), [dates]);
  const t0 = t[0];
  const span = Math.max(DAY, t[t.length - 1] - t0);
  const x = (i: number) => PAD.l + ((t[i] - t0) / span) * IW;

  const visible = series.filter((s) => !hidden.has(s.key));
  const nums = visible.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const lo = Math.max(0, Math.floor(Math.min(target, ...(nums.length ? nums : [target])) - 0.5));
  const hi = 9;
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * IH;
  const ticks = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);

  // a few date labels, never overlapping (~80px apart)
  const xTicks: number[] = [];
  const gap = narrow ? 64 : 80;
  for (let i = 0; i < dates.length; i++) if (!xTicks.length || x(i) - x(xTicks[xTicks.length - 1]) >= gap) xTicks.push(i);
  if (xTicks.length > 1 && x(dates.length - 1) - x(xTicks[xTicks.length - 1]) < 50) xTicks.pop();
  if (xTicks[xTicks.length - 1] !== dates.length - 1) xTicks.push(dates.length - 1);

  // end labels: at each line's last value, pushed apart so they never collide
  const ends = visible
    .map((s) => {
      let i = s.values.length - 1;
      while (i >= 0 && s.values[i] === null) i--;
      return i < 0 ? null : { s, i, v: s.values[i] as number, ly: y(s.values[i] as number) };
    })
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .sort((a, b) => a.ly - b.ly);
  for (let k = 1; k < ends.length; k++) if (ends[k].ly - ends[k - 1].ly < 16) ends[k].ly = ends[k - 1].ly + 16;
  const overflow = ends.length ? ends[ends.length - 1].ly - (PAD.t + IH) : 0;
  if (overflow > 0) for (const e of ends) e.ly -= overflow;

  const path = (vals: (number | null)[]) => {
    let d = "";
    let pen = false;
    vals.forEach((v, i) => {
      if (v === null) return (pen = false);
      d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
      pen = true;
    });
    return d;
  };

  const onMove = (e: React.PointerEvent) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 1; i < dates.length; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setHover(best);
  };

  const change = (s: CompareSeries) => s.change;

  const hoverRows = hover === null ? [] : visible.map((s) => ({ s, v: s.values[hover] })).filter((r) => r.v !== null).sort((a, b) => (b.v as number) - (a.v as number));

  return (
    <div>
      {/* legend: click to show/hide a skill */}
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Show or hide skills">
        {series.map((s) => {
          const off = hidden.has(s.key);
          const c = change(s);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={!off}
              onClick={() => setHidden((h) => { const n = new Set(h); if (n.has(s.key)) n.delete(s.key); else n.add(s.key); return n; })}
              className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs transition ${off ? "border-slate-200 bg-white text-slate-400" : "border-slate-300 bg-slate-50 text-slate-800"}`}
            >
              <svg width="16" height="8" aria-hidden><line x1="1" x2="15" y1="4" y2="4" stroke={off ? "#cbd5e1" : s.color} strokeWidth="3" strokeLinecap="round" /></svg>
              <span className="font-semibold">{s.name}</span>
              {c !== null && <span className={off ? "" : c > 0 ? "text-emerald-700" : c < 0 ? "text-rose-700" : "text-slate-500"}>{c > 0 ? `▲ ${band(c)}` : c < 0 ? `▼ ${band(-c)}` : "→ 0.0"}</span>}
            </button>
          );
        })}
      </div>

      <div className="relative" ref={boxRef}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="block w-full touch-pan-y select-none" style={{ height: H }}
          role="img"
          aria-label={`Band level per skill from ${fmt(dates[0])} to ${fmt(dates[dates.length - 1])}`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          {/* target zone above the target line */}
          <rect x={PAD.l} y={PAD.t} width={IW} height={Math.max(0, y(target) - PAD.t)} fill="#10b981" opacity={0.06} />
          {ticks.map((v) => (
            <g key={v}>
              <line x1={PAD.l} x2={PAD.l + IW} y1={y(v)} y2={y(v)} stroke="#e2e8f0" strokeWidth={1} />
              <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="#64748b">{v}</text>
            </g>
          ))}
          {xTicks.map((i) => (
            <text key={i} x={x(i)} y={H - 10} textAnchor={i === 0 ? "start" : i === dates.length - 1 ? "end" : "middle"} fontSize="11" fill="#64748b">{fmt(dates[i])}</text>
          ))}
          <line x1={PAD.l} x2={PAD.l + IW} y1={y(target)} y2={y(target)} stroke="#64748b" strokeWidth={1.5} strokeDasharray="6 4" />
          <text x={PAD.l + 6} y={y(target) - 6} fontSize="11" fill="#475569">Target {band(target)}</text>

          {visible.map((s) => (
            <path key={s.key} d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
          ))}
          {/* small dots where the skill was actually tested */}
          {visible.flatMap((s) =>
            s.values.map((v, i) => (v !== null && s.tested[i] ? <circle key={`${s.key}-${i}`} cx={x(i)} cy={y(v)} r={2.75} fill={s.color} stroke="#fff" strokeWidth={1.5} /> : null)),
          )}
          {/* the latest point of each line, ringed in the surface colour */}
          {ends.map((e) => (
            <circle key={e.s.key} cx={x(e.i)} cy={y(e.v)} r={4.5} fill={e.s.color} stroke="#fff" strokeWidth={2} />
          ))}
          {/* end labels: name + current band, in text colour beside a coloured key */}
          {ends.map((e) => (
            <g key={`l-${e.s.key}`}>
              {Math.abs(e.ly - y(e.v)) > 1 && <line x1={x(e.i) + 6} x2={PAD.l + IW + 8} y1={y(e.v)} y2={e.ly} stroke="#cbd5e1" strokeWidth={1} />}
              <line x1={PAD.l + IW + 10} x2={PAD.l + IW + 20} y1={e.ly} y2={e.ly} stroke={e.s.color} strokeWidth={3} strokeLinecap="round" />
              <text x={PAD.l + IW + 24} y={e.ly + 4} fontSize="12" fill="#0f172a">
                <tspan fontWeight="700">{band(e.v)}</tspan>
                {!narrow && <tspan fill="#475569"> {e.s.name}</tspan>}
              </text>
            </g>
          ))}

          {hover !== null && (
            <g pointerEvents="none">
              <line x1={x(hover)} x2={x(hover)} y1={PAD.t} y2={PAD.t + IH} stroke="#94a3b8" strokeWidth={1} />
              {hoverRows.map((r) => (
                <circle key={r.s.key} cx={x(hover)} cy={y(r.v as number)} r={4.5} fill={r.s.color} stroke="#fff" strokeWidth={2} />
              ))}
            </g>
          )}
        </svg>

        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[150px] rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg"
            style={x(hover) / W > 0.55 ? { right: `${100 - (x(hover) / W) * 100 + 2}%` } : { left: `${(x(hover) / W) * 100 + 2}%` }}
          >
            <div className="mb-1 font-semibold text-slate-700">{fmt(dates[hover])}</div>
            {hoverRows.length === 0 && <div className="text-slate-400">No scores yet</div>}
            {hoverRows.map((r) => (
              <div key={r.s.key} className="flex items-center gap-2 py-0.5">
                <svg width="12" height="6" aria-hidden><line x1="1" x2="11" y1="3" y2="3" stroke={r.s.color} strokeWidth="3" strokeLinecap="round" /></svg>
                <span className="font-bold text-slate-900">{band(r.v as number)}</span>
                <span className="text-slate-500">{r.s.name}</span>
              </div>
            ))}
            <div className="mt-1 border-t border-slate-100 pt-1 text-slate-400">Target {band(target)}</div>
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">Each line is the skill&apos;s level (average of its last 3 tests) on each day you were tested. The shaded area is at or above your target. Hover or tap the chart to compare a date.</p>
        <button type="button" className="text-xs font-semibold text-indigo-700" onClick={() => setTable((v) => !v)} aria-expanded={table}>
          {table ? "Hide table" : "Show as table"}
        </button>
      </div>
      {table && (
        <div className="mt-2 max-h-64 overflow-auto rounded-lg border border-slate-200">
          <table className="w-full text-right text-xs">
            <thead className="sticky top-0 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-2 py-1 text-left">Date</th>
                {series.map((s) => <th key={s.key} className="px-2 py-1">{s.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {dates.map((d, i) => (
                <tr key={d} className="border-t border-slate-100">
                  <td className="px-2 py-1 text-left">{fmt(d)}</td>
                  {series.map((s) => <td key={s.key} className="px-2 py-1 tabular-nums">{s.values[i] === null ? "–" : band(s.values[i] as number)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
