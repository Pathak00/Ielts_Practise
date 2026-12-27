import Link from "next/link";
import { redirect } from "next/navigation";
import { getCueCards, getSpeakingP1 } from "@/lib/content";
import { attemptsList, pickFresh, usedContentIds } from "@/lib/data";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
import { PageHeader, ActionCard, More, Notice, SectionTitle } from "@/components/page";

export const dynamic = "force-dynamic";

export default async function SpeakingPage({ searchParams }: { searchParams: Promise<{ part?: string }> }) {
  const sp = await searchParams;
  const p1 = getSpeakingP1();
  const cards = getCueCards();
  if (sp.part === "2") {
    const c = await pickFresh(cards);
    if (c) redirect(`/speaking/session?p2=${c.id}`);
  }
  if (sp.part === "1") {
    const t = await pickFresh(p1);
    if (t) redirect(`/speaking/session?p1=${t.id}`);
  }
  const used = await usedContentIds();
  const recent = await attemptsList("speaking", 5);
  return (
    <div className="space-y-6">
      <PageHeader title="Speaking" subtitle="The app plays the examiner: it reads each question aloud, records your answer and writes down what you said, so it can be marked." />

      <div className="grid gap-4 md:grid-cols-3">
        <ActionCard href="/speaking/mock" icon="🎤" title="Full speaking test" meta="11–14 min · Parts 1–3" highlight cta="Start the test">
          The whole test: short questions, a 2-minute talk, then a discussion.
        </ActionCard>
        <ActionCard href="/speaking?part=2" icon="🗣️" title="2-minute talk" meta="Part 2 · 4 min" cta="Get a topic">
          1 minute to prepare, then talk for up to 2 minutes on a topic card.
        </ActionCard>
        <ActionCard href="/speaking?part=1" icon="💬" title="Quick questions" meta="Part 1 · 4–5 min" cta="Start">
          Short everyday questions about you, such as your home, work or hobbies.
        </ActionCard>
      </div>

      <Link href="/speaking/book" className="card flex items-center gap-4 border-2 border-amber-200 bg-amber-50/60 hover:border-amber-300">
        <span className="text-3xl">📕</span>
        <span className="flex-1">
          <span className="block font-semibold">Have a Cambridge IELTS book? Do its Speaking test here</span>
          <span className="block text-sm text-slate-600">Type the book&apos;s questions once; the app reads them out, records you and marks your answers.</span>
        </span>
        <span className="font-semibold text-amber-800">Open →</span>
      </Link>

      <Notice>
        Use Chrome or Edge so the app can write down your words as you speak. Your scores are estimates: pronunciation can&apos;t be judged fully from text.
      </Notice>

      {recent.length > 0 && (
        <section className="card">
          <SectionTitle>Your recent attempts</SectionTitle>
          <ul className="divide-y divide-slate-100">
            {recent.map((a) => (
              <li key={a.id}>
                <Link href={`/speaking/attempt/${a.id}`} className="flex items-center gap-3 py-2.5 text-sm hover:text-indigo-700">
                  <Band value={a.band} size="sm" />
                  <span className="flex-1 font-medium">{a.title}</span>
                  <span className="text-xs text-slate-500">{fmtDateTime(a.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <More title="Or choose a 2-minute talk topic" hint={`${cards.length} topic cards. Each includes the Part 3 discussion.`}>
        <ul className="divide-y divide-slate-100">
          {cards.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2.5">
              <Link className="min-w-0 flex-1 text-sm hover:text-indigo-700" href={`/speaking/session?p2=${c.id}`}>
                {c.title}
                {used.has(c.id) && <span className="tag-done ml-2">✓ done</span>}
              </Link>
              <Link className="shrink-0 text-xs font-semibold text-indigo-700 hover:underline" href={`/speaking/session?p2=${c.id}&p3=${c.id}`}>
                + discussion
              </Link>
            </li>
          ))}
        </ul>
      </More>

      <More title="Or choose a quick-questions topic" hint={`${p1.length} everyday topics`}>
        <div className="flex flex-wrap gap-2">
          {p1.map((t) => (
            <Link key={t.id} className={used.has(t.id) ? "chip bg-emerald-50" : "chip"} href={`/speaking/session?p1=${t.id}`}>
              {t.topic}
              {used.has(t.id) ? " ✓" : ""}
            </Link>
          ))}
        </div>
      </More>
    </div>
  );
}
