import { redirect } from "next/navigation";
import Link from "next/link";
import { getSettings, planTarget } from "@/lib/settings";
import { latestBands, streakInfo, weakestTypes, slotNow, camPicks } from "@/lib/data";
import { planFor, PHASE_LABEL } from "@/lib/schedule";
import { todayKTM, nowKTM, fmtDate } from "@/lib/time";
import { formatBand, neededForTarget, overallBand, SECTIONS } from "@/lib/scoring";
import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { typeLabel } from "@/lib/official";
import { inProgressMock } from "@/lib/mock";
import { Band } from "@/components/ui";
import { dueCount } from "@/lib/vocab";
import TodayPlan from "./TodayPlan";

export const dynamic = "force-dynamic";

const SECTION_ICON = { listening: "🎧", reading: "📖", writing: "✍️", speaking: "🎤" } as const;

function greeting() {
  const h = nowKTM().hour;
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Dashboard() {
  const s = await getSettings();
  if (!s.examAsked) redirect("/welcome");
  const today = todayKTM();
  const { bands, known, predicted } = await latestBands();
  const st = await streakInfo();
  const weak = await weakestTypes(3);
  const plan = planFor(today, planTarget(s), weak, await camPicks(s.cambridgeBooks ?? []), s.testFormat ?? "computer");
  const vocabDue = await dueCount();
  const openMock = await inProgressMock();
  const missing = SECTIONS.filter((sec) => known[sec] === undefined);
  const overall = missing.length === 0 ? overallBand(known as Record<(typeof SECTIONS)[number], number>) : null;
  const needed = neededForTarget(known, s.targetBand);
  const gap = overall !== null ? Math.max(0, s.targetBand - overall) : null;
  const progressPct = overall !== null ? Math.min(100, (overall / s.targetBand) * 100) : 0;
  const topWeak = weak.find((w) => w.pct < 70) ?? weak[0];

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="eyebrow">
          {plan.weekday}, {fmtDate(today)} · {PHASE_LABEL[plan.phase]}
        </div>
        <h1 className="h1">{greeting()} 👋</h1>
        <p className="max-w-2xl text-[15px] text-slate-600">{plan.headline}</p>
      </header>

      {openMock && (
        <Link href={`/mock/${openMock.id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 hover:bg-amber-100">
          <span>
            ⏱ You have an unfinished <b>{openMock.type} mock test</b>.
          </span>
          <span className="font-semibold">Continue →</span>
        </Link>
      )}

      <TodayPlan
        date={today}
        slot={slotNow()}
        day={plan.day}
        night={plan.night}
        dayLabel={`Afternoon · ${s.daySessionTime}`}
        nightLabel={`Evening · ${s.nightSessionTime}`}
      />

      <section className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="h2">Where you stand</h2>
            <p className="muted">Your latest score in each part of the test.</p>
          </div>
          <Link href="/official" className="btn-secondary">
            + Add an official test score
          </Link>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-[220px_1fr]">
          <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
            <Band value={predicted} size="lg" />
            <div>
              <div className="text-sm font-semibold">Overall band</div>
              <div className="text-xs text-slate-500">Goal: {formatBand(s.targetBand)}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {SECTIONS.map((sec) => {
              const b = bands[sec];
              const isEst = sec === "writing" || sec === "speaking";
              return (
                <div key={sec} className="rounded-2xl border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium capitalize">
                      {SECTION_ICON[sec]} {sec}
                    </span>
                  </div>
                  <div className="mt-2 text-2xl font-bold">{b ? formatBand(b.band) : "–"}</div>
                  <div className="text-xs text-slate-500">{b ? `${isEst ? "estimate" : b.kind === "official" ? "official test" : b.kind === "test" ? "full practice test" : "mock test"} · ${fmtDate(b.date.slice(0, 10))}` : "no score yet"}</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-5">
          {overall !== null ? (
            <>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-medium">{gap === 0 ? "🎯 You're at your goal. Keep it steady!" : `🎯 ${formatBand(gap!)} band to go to reach ${formatBand(s.targetBand)}`}</span>
                <span className="text-slate-500">
                  {formatBand(overall)} / {formatBand(s.targetBand)}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100">
                <div className="h-2.5 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500" style={{ width: `${progressPct}%` }} />
              </div>
            </>
          ) : (
            <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">
              🎯{" "}
              {missing.length === 4
                ? "No scores yet. Start with today's plan and your scores will appear here."
                : needed.needed !== null
                  ? `To reach ${formatBand(s.targetBand)} you need about ${formatBand(needed.needed)} in ${missing.join(" and ")}. Do a test in ${missing.length > 1 ? "those parts" : "that part"} to see your overall band.`
                  : `Add scores for ${missing.join(" and ")} to see your overall band.`}
            </p>
          )}
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <section className="card">
          <div className="text-sm font-medium text-slate-500">Study streak</div>
          <div className="mt-1 text-3xl font-bold">
            🔥 {st.streak} day{st.streak === 1 ? "" : "s"}
          </div>
          <p className="muted mt-1">{st.practisedToday ? "You've practised today ✓" : "Practise today to keep it going."}</p>
        </section>
        <section className="card flex flex-col">
          <div className="text-sm font-medium text-slate-500">Vocabulary</div>
          <div className="mt-1 text-3xl font-bold">
            {vocabDue} <span className="text-base font-medium text-slate-500">cards due</span>
          </div>
          <Link href="/vocab" className="btn-primary mt-auto self-start">
            Review now
          </Link>
        </section>
        <section className="card flex flex-col">
          <div className="text-sm font-medium text-slate-500">Your weakest area</div>
          {topWeak ? (
            <>
              <div className="mt-1 font-semibold">{typeLabel(topWeak.section, topWeak.qType, READING_TYPE_LABELS)}</div>
              <p className="muted">
                {topWeak.section === "reading" ? "Reading" : "Listening"} · {Math.round(topWeak.pct)}% correct
              </p>
              <Link
                href={topWeak.section === "reading" ? `/reading?type=${topWeak.qType}` : "/tracker/mistakes?section=listening"}
                className="btn-secondary mt-auto self-start"
              >
                Practise it
              </Link>
            </>
          ) : (
            <p className="muted mt-1">Do some Reading or Listening and we&apos;ll find it for you.</p>
          )}
        </section>
      </div>
    </div>
  );
}
