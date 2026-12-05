import Link from "next/link";
import { getOfficialSources } from "@/lib/content";
import { getSettings } from "@/lib/settings";
import { accuracyByType, attemptsList } from "@/lib/data";
import { LISTENING_TYPE_LABELS } from "@/lib/official";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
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
    <div className="space-y-4">
      <h1 className="h1">Listening</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="h2">Official test</h2>
          <ol className="list-decimal space-y-1 pl-5 text-sm">
            <li>Open an official source below and play the audio there (or use your Cambridge book audio).</li>
            <li>Write answers on paper or straight into the app as you listen — no pausing.</li>
            <li>Type your 40 answers + paste the key → auto-marked → raw score → band.</li>
            <li>Tag each wrong answer (spelling, plural, distractor, missed it, word limit).</li>
          </ol>
          <Link href="/official?section=listening" className="btn-primary">✍️ Enter Listening answers</Link>
          <ul className="space-y-1 text-sm">
            {sources.map((x) => (
              <li key={x.id}>{x.url ? <a className="text-blue-700 hover:underline" href={x.url} target="_blank" rel="noreferrer">{x.name} ↗</a> : <span>{x.name}</span>}</li>
            ))}
          </ul>
        </section>
        <section className="card space-y-3">
          <h2 className="h2">Dictation & spelling drill</h2>
          <p className="text-sm">Part 1 style: names, numbers, dates, addresses and spelled words read by your browser&apos;s voice. <span className="tag-drill">Drill — robotic voice, not exam-like</span></p>
          <Link href="/listening/dictation" className="btn-primary">🔊 Start dictation drill</Link>
        </section>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="h2 mb-2">Accuracy by question type</h2>
          {acc.length === 0 ? <p className="muted">Enter an official test with the answer key to see this.</p> : (
            <ul className="space-y-1 text-sm">
              {acc.map((a) => (
                <li key={a.qType} className="flex items-center gap-2">
                  <span className="w-44 truncate">{LISTENING_TYPE_LABELS[a.qType] ?? a.qType}</span>
                  <div className="h-2 flex-1 rounded bg-slate-100"><div className={`h-2 rounded ${a.pct < 70 ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${a.pct}%` }} /></div>
                  <span className="w-20 text-right text-xs">{Math.round(a.pct)}% ({a.total})</span>
                </li>
              ))}
            </ul>
          )}
          {reasons.length > 0 && <p className="mt-3 text-sm">Most common error: <b>{reasons[0].reason}</b> ({reasons[0].n}×) · <Link className="text-blue-700" href="/tracker/mistakes?section=listening">see all</Link></p>}
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Recent results</h2>
          {recent.length === 0 ? <p className="muted">No Listening results yet.</p> : (
            <ul className="space-y-1.5">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center gap-3 text-sm">
                  <Band value={a.band} size="sm" />
                  <span className="flex-1">{a.title}</span>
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
