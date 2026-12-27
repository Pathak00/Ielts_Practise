import Link from "next/link";
import type { ReactNode } from "react";
import type { ProgressSummary, SkillProgress } from "@/lib/progress";
import { fmtDate } from "@/lib/time";
import SkillCompareChart from "@/components/SkillCompareChart";

export const SECTION_COLORS: Record<string, string> = { listening: "#2563eb", reading: "#059669", writing: "#d97706", speaking: "#7c3aed" };
const ICONS: Record<string, string> = { listening: "🎧", reading: "📖", writing: "✍️", speaking: "🎤" };
const PRACTISE: Record<string, string> = { listening: "/listening", reading: "/reading", writing: "/writing", speaking: "/speaking" };

function Sparkline({ values, color, target }: { values: number[]; color: string; target: number }) {
  if (values.length < 2) return null;
  const w = 120, h = 32, lo = 3, hi = 9;
  const x = (i: number) => (i / (values.length - 1)) * w;
  const y = (b: number) => h - ((Math.min(hi, Math.max(lo, b)) - lo) / (hi - lo)) * h;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-8 w-full" aria-hidden preserveAspectRatio="none">
      <line x1={0} x2={w} y1={y(target)} y2={y(target)} stroke="#94a3b8" strokeDasharray="3 3" strokeWidth={1} />
      <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={2.5} fill={color} />
    </svg>
  );
}

function Change({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-slate-400">need 2+ tests for a trend</span>;
  if (value === 0) return <span className="text-xs text-slate-500">→ no change since you started</span>;
  const up = value > 0;
  return (
    <span className={`text-xs font-medium ${up ? "text-emerald-700" : "text-rose-700"}`}>
      {up ? "▲" : "▼"} {Math.abs(value).toFixed(1)} since you started
    </span>
  );
}

function CompareChart({ p }: { p: ProgressSummary }) {
  const { dates, series } = p.history;
  const shown = series.filter((s) => s.values.some((v) => v !== null));
  if (dates.length < 2 || shown.length === 0) return null;
  return (
    <div className="card">
      <div className="mb-2">
        <h3 className="h2">How your skills compare</h3>
        <p className="muted">Which skills are rising and which are falling behind, on one scale.</p>
      </div>
      <SkillCompareChart
        dates={dates}
        target={p.target}
        series={shown.map((s) => ({
          key: s.section,
          name: s.section[0].toUpperCase() + s.section.slice(1),
          color: SECTION_COLORS[s.section],
          values: s.values,
          tested: s.tested,
          change: p.skills.find((k) => k.section === s.section)?.change ?? null,
        }))}
      />
    </div>
  );
}

function WeakSpots({ p }: { p: ProgressSummary }) {
  const tested = p.skills.some((k) => k.count > 0);
  return (
    <div className="card">
      <div className="mb-3">
        <h3 className="h2">Your weak spots</h3>
        <p className="muted">The areas pulling your score down. Practise these first.</p>
      </div>
      {p.weak.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
          {tested ? "No clear weak spot right now: nothing is below your target with enough answers to be sure. Keep practising and this list will update." : "Take a few tests and your weak spots will show up here."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {p.weak.map((w, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-base" style={{ background: `${SECTION_COLORS[w.section]}1a` }} aria-hidden>{ICONS[w.section]}</span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-semibold">{w.title}</span>
                  <span className="text-xs font-medium uppercase tracking-wide" style={{ color: SECTION_COLORS[w.section] }}>{w.section}</span>
                </div>
                <p className="text-sm text-slate-600">{w.detail}</p>
              </div>
              <Link href={w.href} className="btn-secondary shrink-0 py-1.5 text-sm">Practise →</Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SkillCard({ k, target }: { k: SkillProgress; target: number }) {
  const color = SECTION_COLORS[k.section];
  const name = k.section[0].toUpperCase() + k.section.slice(1);
  return (
    <div className="card space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="font-semibold">{ICONS[k.section]} {name}</span>
        <span className="text-xs text-slate-500">{k.count} test{k.count === 1 ? "" : "s"}</span>
      </div>
      {k.current === null ? (
        <>
          <div className="text-2xl font-bold text-slate-300">–</div>
          <p className="text-xs text-slate-500">No score yet.</p>
          <Link href={PRACTISE[k.section]} className="text-sm font-semibold text-indigo-700">Take a first test →</Link>
        </>
      ) : (
        <>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold" style={{ color }}>{k.current.toFixed(1)}</span>
            <span className="text-xs text-slate-500">
              {k.gap !== null && k.gap > 0 ? `${k.gap.toFixed(1)} to go for ${target.toFixed(1)}` : `at or above ${target.toFixed(1)} ✓`}
            </span>
          </div>
          <div className="relative h-2 rounded bg-slate-100" title={`Band ${k.current} of 9, target ${target}`}>
            <div className="h-2 rounded" style={{ width: `${(k.current / 9) * 100}%`, background: color }} />
            <div className="absolute -top-1 h-4 w-0.5 bg-slate-700" style={{ left: `${(target / 9) * 100}%` }} />
          </div>
          <Change value={k.change} />
          <Sparkline values={k.trend} color={color} target={target} />
          {k.lastDate && <p className="text-xs text-slate-400">Last test {fmtDate(k.lastDate)}</p>}
        </>
      )}
    </div>
  );
}

export function ProgressSummaryView({ p, title, actions }: { p: ProgressSummary; title?: string; actions?: ReactNode }) {
  const pct = Math.round((p.plan.day / p.plan.totalDays) * 100);
  return (
    <section className="space-y-3">
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="h2">{title}</h2>}
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-[2fr_1fr]">
        <div className="card">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="h2">Day {p.plan.day} of {p.plan.totalDays}</h2>
            <span className="text-sm text-slate-600">
              {p.plan.hasExam
                ? p.plan.daysLeft === 0 ? `Exam day · ${fmtDate(p.plan.end)}` : `${p.plan.daysLeft} day${p.plan.daysLeft === 1 ? "" : "s"} to your exam · ${fmtDate(p.plan.end)}`
                : `${p.plan.daysLeft} day${p.plan.daysLeft === 1 ? "" : "s"} left in your 30-day plan · no exam booked`}
            </span>
          </div>
          <div className="mt-2 h-3 overflow-hidden rounded bg-slate-100">
            <div className="h-3 rounded bg-indigo-600" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Started {fmtDate(p.plan.start)} · {pct}% of the way.{" "}
            {!p.plan.hasExam && <Link href="/settings" className="text-indigo-700">Add your exam date</Link>}
          </p>
          {p.focus && (
            <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              🎯 <span className="font-semibold">Work on next:</span> {p.focus.reason}{" "}
              <Link href={PRACTISE[p.focus.section]} className="font-semibold text-amber-800 underline">Practise</Link>
            </p>
          )}
        </div>
        <div className="card flex flex-col items-center justify-center text-center">
          <div className="text-xs uppercase tracking-wide text-slate-500">Predicted overall</div>
          <div className="text-4xl font-bold text-indigo-700">{p.overall === null ? "–" : p.overall.toFixed(1)}</div>
          <div className="text-xs text-slate-500">
            {p.overall === null ? "Needs a score in all four skills" : p.overall >= p.target ? `Meets your target of ${p.target.toFixed(1)} ✓` : `Target ${p.target.toFixed(1)}`}
          </div>
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {p.skills.map((k) => <SkillCard key={k.section} k={k} target={p.target} />)}
      </div>
      <WeakSpots p={p} />
      <CompareChart p={p} />
      <p className="text-xs text-slate-500">
        Each skill shows the average of your last 3 scored tests. Writing and Speaking are estimates; drills in Listening and Reading don&apos;t count. The black mark and dashed line are your target.
      </p>
    </section>
  );
}
