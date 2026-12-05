import Link from "next/link";
import { redirect } from "next/navigation";
import { getCueCards, getSpeakingP1 } from "@/lib/content";
import { attemptsList, pickFresh, usedContentIds } from "@/lib/data";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function SpeakingPage({ searchParams }: { searchParams: Promise<{ part?: string }> }) {
  const sp = await searchParams;
  const p1 = getSpeakingP1();
  const cards = getCueCards();
  if (sp.part === "2") {
    const c = pickFresh(cards);
    if (c) redirect(`/speaking/session?p2=${c.id}`);
  }
  const used = usedContentIds();
  const recent = attemptsList("speaking", 8);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Speaking</h1>
        <div className="flex gap-2">
          <Link href="/speaking/mock" className="btn-primary">🎤 Full mock (Parts 1–3)</Link>
          <Link href="/speaking?part=2" className="btn-secondary">Part 2 cue card</Link>
        </div>
      </div>
      <p className="muted">Records your voice, transcribes it live (Chrome/Edge) and marks the transcript. Pronunciation can only be judged roughly from text. Scores are <span className="tag-estimate">estimates</span>.</p>
      {recent.length > 0 && (
        <section className="card">
          <h2 className="h2 mb-2">Recent attempts</h2>
          <ul className="space-y-1.5">
            {recent.map((a) => (
              <li key={a.id}>
                <Link href={`/speaking/attempt/${a.id}`} className="flex items-center gap-3 text-sm hover:text-blue-700">
                  <Band value={a.band} size="sm" />
                  <span className="flex-1">{a.title}</span>
                  <span className="text-xs text-slate-500">{fmtDateTime(a.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="h2 mb-2">Part 1 topics</h2>
          <ul className="grid grid-cols-2 gap-1 text-sm">
            {p1.map((t) => (
              <li key={t.id}><Link className="hover:text-blue-700" href={`/speaking/session?p1=${t.id}`}>{t.topic}{used.has(t.id) ? " ✓" : ""}</Link></li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2 className="h2 mb-2">Part 2 cue cards (+ Part 3)</h2>
          <ul className="space-y-1 text-sm">
            {cards.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2">
                <Link className="hover:text-blue-700" href={`/speaking/session?p2=${c.id}`}>{c.title}{used.has(c.id) ? " ✓" : ""}</Link>
                <Link className="shrink-0 text-xs text-blue-700" href={`/speaking/session?p2=${c.id}&p3=${c.id}`}>+P3</Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
