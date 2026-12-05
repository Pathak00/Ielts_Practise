import Link from "next/link";
import { redirect } from "next/navigation";
import { getPassages, passagesForType } from "@/lib/content";
import { accuracyByType, pickFresh, usedContentIds } from "@/lib/data";
import { READING_TYPES, READING_TYPE_LABELS, type ReadingType } from "@/lib/content-schemas";

export const dynamic = "force-dynamic";

export default async function ReadingPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const sp = await searchParams;
  if (sp.type && (READING_TYPES as readonly string[]).includes(sp.type)) {
    const p = pickFresh(passagesForType(sp.type as ReadingType));
    if (p) redirect(`/reading/${p.id}?type=${sp.type}`);
  }
  const passages = getPassages();
  const acc = Object.fromEntries(accuracyByType("reading").map((r) => [r.qType, r]));
  const used = usedContentIds();
  const fresh = pickFresh(passages);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Reading</h1>
        <div className="flex gap-2">
          {fresh && <Link href={`/reading/${fresh.id}`} className="btn-primary">⏱️ Timed passage (20 min)</Link>}
          <Link href="/official?section=reading" className="btn-secondary">Enter official test</Link>
        </div>
      </div>
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        <span className="tag-drill mr-1">Drill — not score-predictive</span> These passages are original practice material for drilling question types. Only official tests (Cambridge, IELTS Ready, BC familiarisation) predict your Reading band.
      </div>
      <section className="card">
        <h2 className="h2 mb-3">Practise by question type</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {READING_TYPES.map((t) => {
            const n = passagesForType(t).length;
            const a = acc[t];
            return (
              <Link key={t} href={n ? `/reading?type=${t}` : "#"} className={`flex items-center justify-between rounded-lg border p-3 text-sm ${n ? "hover:bg-slate-50" : "pointer-events-none opacity-50"} ${a && a.pct < 70 ? "border-red-200 bg-red-50" : "border-slate-200"}`}>
                <span className="font-medium">{READING_TYPE_LABELS[t as ReadingType]}</span>
                <span className="text-xs text-slate-500">{a ? `${Math.round(a.pct)}% · ${a.total}q` : `${n} sets`}</span>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="card">
        <h2 className="h2 mb-3">Passages</h2>
        <ul className="divide-y divide-slate-100">
          {passages.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <Link href={`/reading/${p.id}`} className="font-medium hover:text-blue-700">{p.id} · {p.title}</Link>
                {used.has(p.id) && <span className="tag-approx ml-2">done</span>}
                <div className="text-xs text-slate-500">{p.topic} · {p.questionSets.map((s) => READING_TYPE_LABELS[s.type]).join(" · ")}</div>
              </div>
              <Link href={`/reading/${p.id}`} className="btn-secondary">Start</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
