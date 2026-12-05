import Link from "next/link";
import { redirect } from "next/navigation";
import { getPassages, passagesForType } from "@/lib/content";
import { accuracyByType, pickFresh, usedContentIds } from "@/lib/data";
import { READING_TYPES, READING_TYPE_LABELS, type ReadingType } from "@/lib/content-schemas";
import { PageHeader, ActionCard, More, Notice, SectionTitle } from "@/components/page";

export const dynamic = "force-dynamic";

export default async function ReadingPage({ searchParams }: { searchParams: Promise<{ type?: string; go?: string }> }) {
  const sp = await searchParams;
  if (sp.type && (READING_TYPES as readonly string[]).includes(sp.type)) {
    const p = pickFresh(passagesForType(sp.type as ReadingType));
    if (p) redirect(`/reading/${p.id}?type=${sp.type}`);
  }
  const passages = getPassages();
  const fresh = pickFresh(passages);
  if (sp.go && fresh) redirect(`/reading/${fresh.id}`);
  const acc = Object.fromEntries(accuracyByType("reading").map((r) => [r.qType, r]));
  const used = usedContentIds();
  const doneCount = passages.filter((p) => used.has(p.id)).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Reading" subtitle="Practise on a screen laid out like the computer test: the passage on one side, the questions on the other." />

      <div className="grid gap-4 md:grid-cols-2">
        {fresh && (
          <ActionCard href={`/reading/${fresh.id}`} icon="⏱️" title="Timed passage" meta="20 min · about 13 questions" highlight cta="Start a passage">
            One passage with mixed question types. Afterwards you see where each answer is in the text.
          </ActionCard>
        )}
        <ActionCard href="/official?section=reading" icon="🏅" title="Mark an official test" meta="60 min · 40 questions" cta="Enter answers">
          Took a Cambridge or British Council practice test? Enter your answers here to get your real band.
        </ActionCard>
      </div>

      <Notice>
        Practice passages show your % correct. Only official tests can predict your band, so treat the practice band as a rough guide.
      </Notice>

      <section id="types" className="card scroll-mt-20">
        <SectionTitle hint="Tap a type to get a passage that tests it. Red means under 70% correct, so practise those first.">Practise one question type</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-2">
          {READING_TYPES.map((t) => {
            const n = passagesForType(t).length;
            const a = acc[t];
            const weak = a && a.pct < 70;
            return (
              <Link
                key={t}
                href={n ? `/reading?type=${t}` : "#"}
                className={`rounded-xl border p-3 transition ${n ? "hover:border-indigo-300 hover:bg-indigo-50/40" : "pointer-events-none opacity-50"} ${weak ? "border-red-200 bg-red-50/60" : "border-slate-200"}`}
              >
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-medium">{READING_TYPE_LABELS[t as ReadingType]}</span>
                  <span className={`text-xs font-semibold ${a ? (weak ? "text-red-600" : "text-emerald-600") : "text-slate-400"}`}>{a ? `${Math.round(a.pct)}%` : "not tried"}</span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100">
                  {a && <div className={`h-1.5 rounded-full ${weak ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${a.pct}%` }} />}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <More title="Or choose a specific passage" hint={`${passages.length} passages · ${doneCount} done`}>
        <ul className="divide-y divide-slate-100">
          {passages.map((p) => (
            <li key={p.id}>
              <Link href={`/reading/${p.id}`} className="group flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium group-hover:text-indigo-700">{p.title}</span>
                    {used.has(p.id) && <span className="tag-done">✓ done</span>}
                  </div>
                  <div className="truncate text-xs text-slate-500">{p.questionSets.map((s) => READING_TYPE_LABELS[s.type]).join(" · ")}</div>
                </div>
                <span className="shrink-0 text-sm font-semibold text-indigo-700">Start →</span>
              </Link>
            </li>
          ))}
        </ul>
      </More>
    </div>
  );
}
