import Link from "next/link";
import { attemptsList, accuracyByType, streakInfo } from "@/lib/data";
import { writingCriteria, speakingCriteria, timeStats } from "@/lib/tracker";
import { LineChart, BarChart, type LineSeries } from "@/components/charts";
import { SECTIONS } from "@/lib/scoring";
import { fmtDate } from "@/lib/time";
import { typeLabel } from "@/lib/official";
import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { PageHeader } from "@/components/page";

export const dynamic = "force-dynamic";

const CRIT_COLORS = ["#2563eb", "#059669", "#d97706", "#7c3aed"];

function CriteriaChart({ rows, keys, names }: { rows: Record<string, number | string>[]; keys: string[]; names: string[] }) {
  if (!rows.length) return <p className="muted">No marked attempts yet.</p>;
  return (
    <LineChart
      xLabels={rows.map((r, i) => `${fmtDate(String(r.date))}${rows.filter((x) => x.date === r.date).length > 1 ? ` #${i + 1}` : ""}`)}
      series={keys.map((k, i) => ({ name: names[i], values: rows.map((r) => Number(r[k])), color: CRIT_COLORS[i] }))}
      yMin={3}
      yMax={9}
      height={220}
    />
  );
}

export default async function TrackerPage() {
  const rows = (await attemptsList(undefined, 2000)).filter((a) => a.band !== null && a.kind !== "coached").reverse();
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
  const accR = await accuracyByType("reading");
  const accL = await accuracyByType("listening");
  const w2 = await writingCriteria(2);
  const w1 = await writingCriteria(1);
  const sp = await speakingCriteria();
  const time = await timeStats(14);
  const streak = await streakInfo();
  const totalSlot = time.slot.day + time.slot.night || 1;

  return (
    <div className="space-y-4">
      <PageHeader
        title="My progress"
        subtitle="How your scores, accuracy and study time are changing."
        actions={
          <>
            <Link className="btn-primary" href="/tracker/mistakes">📕 Review my mistakes</Link>
            <a className="btn-secondary" href="/api/export?format=csv">Export CSV</a>
          </>
        }
      />

      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="card py-2"><div className="text-2xl font-bold">{streak.streak}🔥</div><div className="text-xs text-slate-500">day streak</div></div>
        <div className="card py-2"><div className="text-2xl font-bold">{streak.sessionsThisWeek}</div><div className="text-xs text-slate-500">sessions this week</div></div>
        <div className="card py-2"><div className="text-2xl font-bold">{Math.round(time.perSection.reduce((a, s) => a + s.week, 0) / 6) / 10}h</div><div className="text-xs text-slate-500">studied, last 7 days</div></div>
      </div>

      <section className="card">
        <h2 className="h2 mb-2">Band per section over time</h2>
        {series.length === 0 ? <p className="muted">No scored attempts yet.</p> : <LineChart xLabels={dates.map(fmtDate)} series={series} yMin={3} yMax={9} />}
        <p className="mt-1 text-xs text-slate-500">Solid = official/score-predictive (Writing/Speaking: estimates). Dashed = drills (approx., not score-predictive).</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="h2 mb-2">Reading accuracy by question type</h2>
          {accR.length ? <BarChart horizontal categories={accR.map((a) => `${typeLabel("reading", a.qType, READING_TYPE_LABELS)} (${a.total})`)} series={[{ name: "% correct", values: accR.map((a) => Math.round(a.pct)) }]} unit="%" max={100} /> : <p className="muted">No Reading questions answered yet.</p>}
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Listening accuracy by question type</h2>
          {accL.length ? <BarChart horizontal categories={accL.map((a) => `${typeLabel("listening", a.qType, READING_TYPE_LABELS)} (${a.total})`)} series={[{ name: "% correct", values: accL.map((a) => Math.round(a.pct)) }]} unit="%" max={100} /> : <p className="muted">Enter an official Listening test with question types to see this.</p>}
        </section>
      </div>
      <p className="-mt-2 text-xs text-slate-500">Types under 70 % (with ≥ 4 questions) get extra drills in Today&apos;s plan. Numbers in brackets = questions answered.</p>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="h2 mb-2">Writing Task 2 criteria <span className="tag-estimate">estimate</span></h2>
          <CriteriaChart rows={w2} keys={["ta", "cc", "lr", "gra"]} names={["Task Response", "Coherence & Cohesion", "Lexical Resource", "Grammar"]} />
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Writing Task 1 criteria <span className="tag-estimate">estimate</span></h2>
          <CriteriaChart rows={w1} keys={["ta", "cc", "lr", "gra"]} names={["Task Achievement", "Coherence & Cohesion", "Lexical Resource", "Grammar"]} />
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Speaking criteria <span className="tag-estimate">estimate</span></h2>
          <CriteriaChart rows={sp} keys={["fc", "lr", "gra", "pron"]} names={["Fluency & Coherence", "Lexical Resource", "Grammar", "Pronunciation (rough)"]} />
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Speaking rate</h2>
          {sp.length ? <LineChart xLabels={sp.map((r) => fmtDate(r.date))} series={[{ name: "words per minute", values: sp.map((r) => r.wpm), color: "#7c3aed" }]} height={220} /> : <p className="muted">No marked Speaking attempts yet.</p>}
          <p className="mt-1 text-xs text-slate-500">Natural, fluent speech is usually around 120–160 wpm.</p>
        </section>
      </div>

      <section className="card">
        <h2 className="h2 mb-2">Study time</h2>
        <BarChart categories={time.dayList.map((d, i) => (i === 0 || d.endsWith("-01") ? fmtDate(d) : String(Number(d.slice(8)))))} series={[{ name: "minutes", values: time.perDay.map((m) => Math.round(m)) }]} unit=" min" height={200} />
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-slate-500"><th>Section</th><th className="text-right">7 days</th><th className="text-right">30 days</th></tr></thead>
            <tbody>
              {time.perSection.map((s) => (
                <tr key={s.section} className="border-t border-slate-100"><td className="capitalize">{s.section}</td><td className="text-right">{Math.round(s.week)} min</td><td className="text-right">{Math.round(s.month)} min</td></tr>
              ))}
            </tbody>
          </table>
          <div className="text-sm">
            <div className="mb-1 font-medium">Day vs night sessions (30 days)</div>
            <div className="flex h-4 overflow-hidden rounded bg-slate-100">
              <div className="bg-amber-400" style={{ width: `${(time.slot.day / totalSlot) * 100}%` }} />
              <div className="bg-indigo-600" style={{ width: `${(time.slot.night / totalSlot) * 100}%` }} />
            </div>
            <div className="mt-1 flex justify-between text-xs text-slate-600"><span>☀️ 13:30 slot: {Math.round(time.slot.day)} min</span><span>🌙 21:00 slot: {Math.round(time.slot.night)} min</span></div>
          </div>
        </div>
      </section>
    </div>
  );
}
