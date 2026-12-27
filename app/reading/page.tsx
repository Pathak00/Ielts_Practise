import Link from "next/link";
import { redirect } from "next/navigation";
import { getPassages, passagesForType, getReadingTests } from "@/lib/content";
import { accuracyByType, pickFresh, usedContentIds } from "@/lib/data";
import { READING_TYPES, READING_TYPE_LABELS, type ReadingType } from "@/lib/content-schemas";
import { PageHeader, ActionCard, More, Notice, SectionTitle } from "@/components/page";

export const dynamic = "force-dynamic";

export default async function ReadingPage({ searchParams }: { searchParams: Promise<{ type?: string; go?: string }> }) {
  const sp = await searchParams;
  const tests = getReadingTests();
  const freshTest = await pickFresh(tests);
  if (sp.go === "test" && freshTest) redirect(`/reading/test/${freshTest.id}`);
  if (sp.type && (READING_TYPES as readonly string[]).includes(sp.type)) {
    const p = await pickFresh(passagesForType(sp.type as ReadingType));
    if (p) redirect(`/reading/${p.id}?type=${sp.type}`);
  }
  const passages = getPassages();
  const fresh = await pickFresh(passages);
  if (sp.go === "1" && fresh) redirect(`/reading/${fresh.id}`);
  const acc = Object.fromEntries((await accuracyByType("reading")).map((r) => [r.qType, r]));
  const used = await usedContentIds();
  const doneCount = passages.filter((p) => used.has(p.id)).length;

  return (
    <div className="space-y-6">
      <PageHeader title="Reading" subtitle="Practise on a screen laid out like the computer test: the passage on one side, the questions on the other." />

      <div className="grid gap-4 md:grid-cols-2">
        {freshTest && (
          <ActionCard href={`/reading/test/${freshTest.id}`} icon="📖" title="Full Reading test" meta="60 min · 3 passages · ≈ 40 questions" highlight cta="Start a test">
            Exactly like the computer exam: three passages, Part 1–3 tabs, one timer. Gives you a band.
          </ActionCard>
        )}
        {fresh && (
          <ActionCard href={`/reading/${fresh.id}`} icon="⏱️" title="One passage" meta="20 min · about 13 questions" cta="Start a passage">
            A shorter session with mixed question types. Afterwards you see where each answer is in the text.
          </ActionCard>
        )}
      </div>

      <Notice>
        All passages and questions are original, written in the official format. Bands use the official conversion table but are estimates.
      </Notice>

      <section className="card">
        <SectionTitle hint={`${tests.length} full tests · ${tests.filter((t) => used.has(t.id)).length} done`}>All full Reading tests</SectionTitle>
        <ul className="grid gap-2 sm:grid-cols-2">
          {tests.map((t) => (
            <li key={t.id}>
              <Link href={`/reading/test/${t.id}`} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm hover:border-indigo-300 hover:bg-indigo-50/40">
                <span className="min-w-0">
                  <span className="font-medium">{t.title}</span> {used.has(t.id) && <span className="tag-done ml-1">✓ done</span>}
                  <span className="block truncate text-xs text-slate-500">{t.passages.map((id) => passages.find((p) => p.id === id)?.title).join(" · ")}</span>
                </span>
                <span className="shrink-0 font-semibold text-indigo-700">Start →</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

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

      <p className="text-center text-sm text-slate-500">
        Have a Cambridge IELTS book? <Link className="font-semibold text-indigo-700 hover:underline" href="/book?section=reading">Use the answer sheet for its tests</Link>. Or do a free official test online, then <Link className="font-semibold text-indigo-700 hover:underline" href="/official?section=reading">record its score</Link>.
      </p>
    </div>
  );
}
