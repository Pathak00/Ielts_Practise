import Link from "next/link";
import { attemptsList } from "@/lib/data";
import { LineChart, type LineSeries } from "@/components/charts";
import { SECTIONS } from "@/lib/scoring";
import { fmtDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default function TrackerPage() {
  const rows = attemptsList(undefined, 2000).filter((a) => a.band !== null).reverse();
  const dates = [...new Set(rows.map((r) => r.createdAt.slice(0, 10)))];
  const series: LineSeries[] = [];
  const colors: Record<string, string> = { listening: "#2563eb", reading: "#059669", writing: "#d97706", speaking: "#7c3aed" };
  for (const s of SECTIONS) {
    for (const scored of [true, false]) {
      const vals = dates.map((d) => {
        const xs = rows.filter((r) => r.section === s && r.createdAt.startsWith(d) && (s === "writing" || s === "speaking" ? scored : (r.kind !== "drill") === scored));
        return xs.length ? xs[xs.length - 1].band : null;
      });
      if (vals.some((v) => v !== null))
        series.push({ name: `${s[0].toUpperCase() + s.slice(1)}${s === "writing" || s === "speaking" ? " (est.)" : scored ? " (official)" : " (drill, approx.)"}`, values: vals, dashed: !scored, color: colors[s] });
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Performance tracker</h1>
        <Link className="btn-secondary" href="/tracker/mistakes">Mistake log</Link>
      </div>
      <section className="card">
        <h2 className="h2 mb-2">Band per section over time</h2>
        {series.length === 0 ? <p className="muted">No scored attempts yet.</p> : <LineChart xLabels={dates.map(fmtDate)} series={series} yMin={3} yMax={9} />}
        <p className="mt-1 text-xs text-slate-500">Solid = official/score-predictive (Writing/Speaking: estimates). Dashed = drills (approx., not score-predictive).</p>
      </section>
    </div>
  );
}
