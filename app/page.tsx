import Link from "next/link";
import { getSettings, hasApiKey } from "@/lib/settings";
import { latestBands, streakInfo, weakestTypes, slotNow } from "@/lib/data";
import { planFor, PHASE_LABEL, type PlanItem } from "@/lib/schedule";
import { todayKTM, daysBetween, fmtDate } from "@/lib/time";
import { targetSentence, formatBand, SECTIONS } from "@/lib/scoring";
import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { typeLabel } from "@/lib/official";
import { inProgressMock } from "@/lib/mock";
import { Band } from "@/components/ui";
import { dueCount } from "@/lib/vocab";

export const dynamic = "force-dynamic";

function PlanList({ items }: { items: PlanItem[] }) {
  if (!items.length) return <p className="muted">Nothing scheduled.</p>;
  return (
    <ul className="space-y-2">
      {items.map((it, i) => (
        <li key={i}>
          <Link href={it.href} className={`flex items-center justify-between gap-3 rounded-lg border p-3 hover:bg-slate-50 ${it.adaptive ? "border-amber-300 bg-amber-50" : "border-slate-200"}`}>
            <div>
              <div className="font-medium">{it.title}</div>
              {it.note && <div className="text-xs text-slate-500">{it.note}</div>}
            </div>
            <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{it.minutes} min</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const s = getSettings();
  const today = todayKTM();
  const left = daysBetween(today, s.examDate);
  const { bands, known, predicted } = latestBands();
  const st = streakInfo();
  const weak = weakestTypes(3);
  const plan = planFor(today, s.examDate, weak);
  const slot = slotNow();
  const vocabDue = dueCount();
  const openMock = inProgressMock();

  return (
    <div className="space-y-4">
      {openMock && (
        <Link href={`/mock/${openMock.id}`} className="flex items-center justify-between rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
          <span>⏱ You have a <b>{openMock.type}</b> mock in progress.</span>
          <span className="font-semibold">Continue →</span>
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">
            {plan.weekday}, {fmtDate(today)}
          </h1>
          <p className="muted">
            Phase: <b>{PHASE_LABEL[plan.phase]}</b> · {plan.headline}
          </p>
        </div>
        <div className="card flex items-center gap-3 py-2">
          <div className="text-3xl font-bold text-blue-700">{left >= 0 ? left : 0}</div>
          <div className="text-xs leading-tight text-slate-600">
            days to exam
            <br />
            {fmtDate(s.examDate)} · IELTS {s.module === "academic" ? "Academic" : "General"}
          </div>
        </div>
      </div>

      {!hasApiKey() && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          No API key configured — marking screens use <b>Copy marking prompt</b> for claude.ai. Add <code>ANTHROPIC_API_KEY</code> to <code>.env.local</code> for in-app marking.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {(["day", "night"] as const).map((k) => (
          <section key={k} className={`card ${slot === k ? "ring-2 ring-blue-500" : ""}`}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="h2">{k === "day" ? `☀️ ${s.daySessionTime} session` : `🌙 After ${s.nightSessionTime}`}</h2>
              {slot === k && <span className="tag bg-blue-600 text-white">Now</span>}
            </div>
            <PlanList items={plan[k]} />
          </section>
        ))}
      </div>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">Latest bands</h2>
          <Link href="/official" className="btn-secondary">
            + Enter official test score
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {SECTIONS.map((sec) => (
            <div key={sec} className="flex items-center gap-2">
              <Band value={bands[sec]?.band} />
              <div className="text-sm">
                <div className="font-medium capitalize">{sec}</div>
                <div className="text-xs text-slate-500">
                  {bands[sec] ? (
                    <>
                      {fmtDate(bands[sec]!.date.slice(0, 10))} · {sec === "writing" || sec === "speaking" ? "estimate" : bands[sec]!.kind}
                    </>
                  ) : (
                    "no data"
                  )}
                </div>
              </div>
            </div>
          ))}
          <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-2">
            <Band value={predicted} size="lg" />
            <div className="text-sm">
              <div className="font-semibold">Predicted overall</div>
              <div className="text-xs text-slate-500">target {formatBand(s.targetBand)}</div>
            </div>
          </div>
        </div>
        <p className="mt-3 rounded-lg bg-slate-50 p-2 text-sm">🎯 {targetSentence(known, s.targetBand)}</p>
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <section className="card">
          <h2 className="h2 mb-2">Streak</h2>
          <div className="text-3xl font-bold">🔥 {st.streak} day{st.streak === 1 ? "" : "s"}</div>
          <p className="muted">
            {st.sessionsThisWeek} session{st.sessionsThisWeek === 1 ? "" : "s"} this week{st.practisedToday ? " · practised today ✓" : ""}
          </p>
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Weakest 3 question types</h2>
          {weak.length === 0 ? (
            <p className="muted">Not enough data yet — do some Reading/Listening first.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {weak.map((w) => (
                <li key={w.section + w.qType} className="flex justify-between">
                  <span>
                    <span className="capitalize text-slate-500">{w.section[0].toUpperCase()}</span> · {typeLabel(w.section, w.qType, READING_TYPE_LABELS)}
                  </span>
                  <b className={w.pct < 70 ? "text-red-600" : ""}>{Math.round(w.pct)}%</b>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Vocabulary</h2>
          <div className="text-3xl font-bold">{vocabDue}</div>
          <p className="muted mb-2">cards due today</p>
          <Link href="/vocab" className="btn-primary">
            Review now
          </Link>
        </section>
      </div>
    </div>
  );
}
