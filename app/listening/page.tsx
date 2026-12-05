import Link from "next/link";
import { getOfficialSources } from "@/lib/content";
import { getSettings } from "@/lib/settings";
import { accuracyByType, attemptsList } from "@/lib/data";
import { LISTENING_TYPE_LABELS } from "@/lib/official";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
import { PageHeader, ActionCard, SectionTitle } from "@/components/page";
import { getDb, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default function ListeningPage() {
  const s = getSettings();
  const sources = getOfficialSources().filter((x) => x.sections.includes("listening") && (x.body === "any" || x.body === s.bookingBody) && x.id !== "other");
  const acc = accuracyByType("listening");
  const recent = attemptsList("listening", 10);
  const reasons = getDb()
    .select({ reason: schema.mistakes.reason, n: sql<number>`count(*)` })
    .from(schema.mistakes)
    .where(eq(schema.mistakes.section, "listening"))
    .groupBy(schema.mistakes.reason)
    .all()
    .filter((r) => r.reason)
    .sort((a, b) => b.n - a.n);
  return (
    <div className="space-y-6">
      <PageHeader title="Listening" subtitle="Listening audio must come from official tests. Play it there, then enter your answers here to see your score and the kinds of mistakes you make." />

      <div className="grid gap-4 md:grid-cols-2">
        <ActionCard href="/official?section=listening" icon="🏅" title="Mark an official test" meta="30 min · 40 questions" highlight cta="Enter my answers">
          Took a Cambridge or British Council test? Enter your answers and the answer key to get your band.
        </ActionCard>
        <ActionCard href="/listening/dictation" icon="🔊" title="Spelling & numbers drill" meta="10 min" cta="Start the drill">
          Hear names, numbers, dates and addresses, then type them. Part 1 loses easy marks on these.
        </ActionCard>
      </div>

      <section className="card">
        <SectionTitle hint="These open in a new tab.">Where to find official tests</SectionTitle>
        <ol className="mb-4 grid gap-2 text-sm sm:grid-cols-3">
          {["Open a test below (or use your Cambridge book audio).", "Listen once without pausing and write your answers.", "Come back and tap “Mark an official test”."].map((t, i) => (
            <li key={i} className="flex gap-2 rounded-xl bg-slate-50 p-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
        <ul className="grid gap-2 sm:grid-cols-2">
          {sources.map((x) => (
            <li key={x.id}>
              {x.url ? (
                <a className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm hover:border-indigo-300 hover:text-indigo-700" href={x.url} target="_blank" rel="noreferrer">
                  {x.name} <span>↗</span>
                </a>
              ) : (
                <span className="block rounded-xl border border-dashed border-slate-200 p-3 text-sm text-slate-600">📘 {x.name}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <SectionTitle>How you do by question type</SectionTitle>
          {acc.length === 0 ? (
            <p className="muted">This appears after you mark your first official test.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {acc.map((a) => (
                <li key={a.qType} className="flex items-center gap-2">
                  <span className="w-40 truncate">{LISTENING_TYPE_LABELS[a.qType] ?? a.qType}</span>
                  <div className="h-2 flex-1 rounded-full bg-slate-100"><div className={`h-2 rounded-full ${a.pct < 70 ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${a.pct}%` }} /></div>
                  <span className="w-12 text-right text-xs font-semibold">{Math.round(a.pct)}%</span>
                </li>
              ))}
            </ul>
          )}
          {reasons.length > 0 && (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Your most common mistake: <b>{reasons[0].reason}</b> ({reasons[0].n} times). <Link className="font-semibold underline" href="/tracker/mistakes?section=listening">Review them</Link>
            </p>
          )}
        </section>
        <section className="card">
          <SectionTitle>Recent results</SectionTitle>
          {recent.length === 0 ? (
            <p className="muted">No Listening results yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-2 text-sm">
                  <Band value={a.band} size="sm" />
                  <span className="flex-1 font-medium">{a.title}</span>
                  <span className="text-xs text-slate-500">{a.raw}/{a.total} · {fmtDateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
