import { redirect } from "next/navigation";
import Link from "next/link";
import { getSettings, planTarget } from "@/lib/settings";
import { streakInfo, weakestTypes, slotNow, camPicks } from "@/lib/data";
import { planFor, PHASE_LABEL } from "@/lib/schedule";
import { todayKTM, nowKTM, fmtDate } from "@/lib/time";
import { inProgressMock } from "@/lib/mock";
import { dueCount } from "@/lib/vocab";
import TodayPlan from "./TodayPlan";
import { ProgressSummaryView } from "@/components/ProgressSummary";
import { loadProgressSummary } from "@/lib/progress-data";

export const dynamic = "force-dynamic";

function greeting() {
  const h = nowKTM().hour;
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Dashboard() {
  const s = await getSettings();
  if (!s.examAsked) redirect("/welcome");
  const today = todayKTM();
  const summary = await loadProgressSummary(s);
  const st = await streakInfo();
  const weak = await weakestTypes(3);
  const plan = planFor(today, planTarget(s), weak, await camPicks(s.cambridgeBooks ?? []), s.testFormat ?? "computer");
  const vocabDue = await dueCount();
  const openMock = await inProgressMock();

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <div className="eyebrow">
          {plan.weekday}, {fmtDate(today)} · {PHASE_LABEL[plan.phase]}
        </div>
        <h1 className="h1">{greeting()} 👋</h1>
        <p className="max-w-2xl text-[15px] text-slate-600">{plan.headline}</p>
      </header>

      <ProgressSummaryView
        p={summary}
        title="Your progress"
        actions={
          <>
            <Link href="/official" className="btn-secondary">+ Add an official test score</Link>
            <Link href="/tracker" className="btn-secondary">Full progress →</Link>
          </>
        }
      />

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

      <div className="grid gap-4 sm:grid-cols-2">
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
      </div>
    </div>
  );
}
