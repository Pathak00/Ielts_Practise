import Link from "next/link";
import { redirect } from "next/navigation";
import { getListeningTests, getOfficialSources } from "@/lib/content";
import { getSettings } from "@/lib/settings";
import { accuracyByType, attemptsList, pickFresh, usedContentIds } from "@/lib/data";
import { LISTENING_TYPE_LABELS } from "@/lib/official";
import { fmtDateTime } from "@/lib/time";
import { Band, DeleteAttemptButton } from "@/components/ui";
import { PageHeader, ActionCard, SectionTitle, More, Notice } from "@/components/page";
import { getDb, schema } from "@/lib/db";
import { eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function ListeningPage({ searchParams }: { searchParams: Promise<{ go?: string }> }) {
  const sp = await searchParams;
  const all = getListeningTests();
  const realTests = all.filter((t) => t.kind === "real");
  const ttsTests = all.filter((t) => t.kind !== "real");
  const tests = realTests.length ? realTests : ttsTests;
  const used = usedContentIds();
  const fresh = pickFresh(tests);
  if (sp.go === "test" && fresh) redirect(`/listening/test/${fresh.id}`);
  if (sp.go === "part") {
    // least-recently practised single part
    const parts = tests.flatMap((t) => t.parts.map((p) => ({ id: `${t.id}-P${p.n}`, t: t.id, n: p.n })));
    const pick = pickFresh(parts);
    if (pick) redirect(`/listening/test/${pick.t}?part=${pick.n}&mode=practice`);
  }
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
  const doneTests = tests.filter((t) => used.has(t.id)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Listening"
        subtitle="Everything happens here: the app plays a real recording, you answer on screen, and afterwards you see the answers and the transcript."
      />

      <div className="grid gap-4 md:grid-cols-3">
        {fresh && (
          <ActionCard href={`/listening/test/${fresh.id}`} icon="🎧" title="Full Listening test" meta="≈ 30 min · 40 questions" highlight cta="Start a test">
            4 real recordings, heard once, like the exam. Gives you a band.
          </ActionCard>
        )}
        <ActionCard href="/listening?go=part" icon="⏯️" title="Practise one part" meta="7–8 min · 10 questions" cta="Start">
          One section with pause, replay and speed control. Good for short sessions.
        </ActionCard>
        <ActionCard href="/listening/dictation" icon="🔊" title="Spelling & numbers drill" meta="10 min" cta="Start the drill">
          Names, numbers, dates and addresses. Part 1 loses easy marks on these.
        </ActionCard>
      </div>

      <Notice>
        The recordings are real people from <b>VOA Learning English</b> (public domain, US accents), stored in the app so they work offline. The questions are written in the official IELTS formats. Bands use the official conversion table but are estimates: real IELTS has more accents and everyday conversations.
      </Notice>

      <Link href="/book?section=listening" className="card flex items-center gap-4 border-2 border-amber-200 bg-amber-50/60 hover:border-amber-300">
        <span className="text-3xl">📕</span>
        <span className="flex-1">
          <span className="block font-semibold">Have a Cambridge IELTS book? Do its tests here</span>
          <span className="block text-sm text-slate-600">Open each part&apos;s audio from the book&apos;s links (like www.cambridge.org/ELT_IELTS17_t3_audio1), type your answers on screen, then mark them with the book&apos;s key. These give your most accurate band.</span>
        </span>
        <span className="font-semibold text-amber-800">Open →</span>
      </Link>

      <section className="card">
        <SectionTitle hint={`${tests.length} tests · ${doneTests} done. “Section” buttons let you pause and change speed; “Exam” plays everything once.`}>All Listening tests</SectionTitle>
        <ul className="divide-y divide-slate-100">
          {tests.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 font-medium">
                  {t.title}
                  {used.has(t.id) && <span className="tag-done">✓ done</span>}
                </div>
                <div className="truncate text-xs text-slate-500">{t.parts.map((p) => p.title).join(" · ")}</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {t.parts.map((p) => (
                  <Link key={p.n} href={`/listening/test/${t.id}?part=${p.n}&mode=practice`} className={`chip ${used.has(`${t.id}-P${p.n}`) ? "bg-emerald-50" : ""}`} title={p.title}>
                    {t.kind === "real" ? "Section" : "Part"} {p.n}
                  </Link>
                ))}
                <Link href={`/listening/test/${t.id}`} className="btn-primary py-1 text-sm">Exam ▶</Link>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <SectionTitle>How you do by question type</SectionTitle>
          {acc.length === 0 ? (
            <p className="muted">This appears after your first test.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {acc.map((a) => (
                <li key={a.qType} className="flex items-center gap-2">
                  <span className="w-44 truncate">{LISTENING_TYPE_LABELS[a.qType] ?? a.qType}</span>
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
                  {!a.mockId && <DeleteAttemptButton id={a.id} />}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {ttsTests.length > 0 && realTests.length > 0 && (
        <More title="Extra tests with computer voices (optional)" hint={`${ttsTests.length} tests with everyday conversations (forms, maps, bookings), read by your browser's voices.`}>
          <ul className="divide-y divide-slate-100">
            {ttsTests.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <span className="min-w-0 flex-1 font-medium">{t.title} {used.has(t.id) && <span className="tag-done ml-1">✓ done</span>}</span>
                {t.parts.map((p) => (
                  <Link key={p.n} href={`/listening/test/${t.id}?part=${p.n}&mode=practice`} className="chip">Part {p.n}</Link>
                ))}
                <Link href={`/listening/test/${t.id}`} className="btn-secondary py-1 text-sm">Exam ▶</Link>
              </li>
            ))}
          </ul>
        </More>
      )}

      <More title="Extra practice online (optional)" hint="Free official tests on other websites, for when you've finished the ones here.">
        <p className="mb-3 text-sm text-slate-600">
          Do the test on the website, then come back and use <Link className="font-semibold text-indigo-700 hover:underline" href="/official?section=listening">Mark an official test</Link> to record your score here.
        </p>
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
      </More>
    </div>
  );
}
