import Link from "next/link";
import { getTask1, getTask2 } from "@/lib/content";
import { T2_TYPE_LABELS } from "@/lib/content-schemas";
import { usedContentIds } from "@/lib/data";
import { ActionCard, More, PageHeader, SectionTitle } from "@/components/page";
import { LEVELS, slotsFor, type Level } from "@/lib/coach/plan";
import { RULE_NAMES } from "@/lib/coach/rules";
import { suggestLevel } from "@/lib/coach/session";
import { findTask, habitsFromMistakes, listSessions, progress, sentenceHistory } from "@/lib/coach/store";
import { fmtDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function CoachHome({ searchParams }: { searchParams: Promise<{ level?: string; task?: string }> }) {
  const sp = await searchParams;
  const suggested = suggestLevel(sentenceHistory());
  const n = Number(sp.level);
  const level = (n >= 1 && n <= 4 ? n : suggested) as Level;
  const task = sp.task === "1" ? "1" : "2";
  const habits = Object.entries(habitsFromMistakes()).filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const open = listSessions().filter((s) => s.status === "open" && Object.keys(s.state.sentences).length + s.state.plan.length > 0).slice(0, 3);
  const rows = progress().slice(-8);
  const used = usedContentIds();
  const list = task === "1" ? getTask1() : getTask2();

  return (
    <div className="space-y-6">
      <PageHeader title="Think mode" back={{ href: "/writing", label: "Writing" }} subtitle="Build an answer one sentence at a time. I ask questions about your sentence and you fix it. I never write it for you." />

      <section>
        <SectionTitle hint="Levels 1 to 3 move up by themselves when your first drafts get cleaner.">How much help do you want?</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {LEVELS.map((l) => (
            <Link key={l.level} href={`/writing/coach?level=${l.level}${task === "1" ? "&task=1" : ""}`} scroll={false} aria-current={l.level === level} className={`rounded-2xl border p-4 ${l.level === level ? "border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600" : "border-slate-200 bg-white hover:border-indigo-300"}`}>
              <div className="flex flex-wrap items-center gap-x-2 text-sm font-semibold">
                {l.level}. {l.name}
                {l.level === suggested && <span className="tag bg-emerald-100 text-emerald-800">suggested</span>}
              </div>
              <p className="mt-1 text-sm text-slate-600">{l.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <ActionCard post highlight href={`/api/writing/coach/new?task=2&level=${level}`} icon="🧠" title="Task 2 essay" cta="Start thinking">
          Plan your ideas, then build each sentence. Worth twice as much as Task 1.
        </ActionCard>
        <ActionCard post href={`/api/writing/coach/new?task=1&level=${level}`} icon="📊" title="Task 1 report" cta="Start thinking">
          Read the visual, choose what matters, then build each sentence.
        </ActionCard>
      </div>
      <p className="muted -mt-2">No timer, and you can stop after any sentence. Your work is saved.</p>

      {open.length > 0 && (
        <section>
          <SectionTitle>Carry on</SectionTitle>
          <ul className="space-y-2">
            {open.map((s) => {
              const t = findTask(s.contentId);
              const total = t ? slotsFor(t, s.state.level).length : 0;
              return (
                <li key={s.id}>
                  <Link href={`/writing/coach/${s.id}`} className="card flex items-center gap-3 hover:bg-slate-50">
                    <span className="min-w-0 flex-1 text-sm">
                      <span className="line-clamp-1 font-medium">{t ? ("data" in t ? t.title : t.prompt) : s.contentId}</span>
                      <span className="text-xs text-slate-500">{fmtDateTime(s.updatedAt)} · {Object.values(s.state.sentences).filter((x) => x.kept).length} of {total} {s.state.level === 4 ? "paragraphs" : "sentences"}</span>
                    </span>
                    <span className="text-sm font-semibold text-indigo-700">Open →</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {habits.length > 0 && (
        <section className="card">
          <h2 className="font-semibold">Your habits to break</h2>
          <p className="muted">Counted from the mistakes in your marked writing. Think mode looks for these first.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {habits.map(([id, c]) => (
              <li key={id} className="tag bg-slate-100 px-3 py-1 text-sm text-slate-800">{RULE_NAMES[id] ?? id} <b className="ml-1.5 tabular-nums">{c}×</b></li>
            ))}
          </ul>
        </section>
      )}

      {rows.length > 0 && (
        <section className="card overflow-x-auto">
          <h2 className="font-semibold">Are you needing me less?</h2>
          <p className="muted">Both numbers should fall over time. They are averages per {rows.some((r) => r.level === 4) ? "sentence (per paragraph at level 4)" : "sentence"}.</p>
          <table className="mt-3 w-full min-w-[420px] text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1 font-medium">Session</th><th className="font-medium">Level</th><th className="font-medium">Written</th><th className="font-medium">Weaknesses in first draft</th><th className="font-medium">Clues used</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 tabular-nums">
                  <td className="py-1.5"><Link className="text-indigo-700 hover:underline" href={`/writing/coach/${r.id}`}>{r.contentId}</Link> <span className="text-xs text-slate-500">{fmtDateTime(r.date)}</span></td>
                  <td>{r.level}</td><td>{r.sentences}</td><td>{r.firstDraft.toFixed(1)}</td><td>{r.clues.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <More title="Or choose a specific question" hint={`At level ${level}, ${LEVELS[level - 1].name}`} open={!!sp.task}>
        <div className="mb-3 flex gap-2">
          <Link scroll={false} href={`/writing/coach?level=${level}&task=2`} className={task === "2" ? "chip-active" : "chip"}>Task 2 essays</Link>
          <Link scroll={false} href={`/writing/coach?level=${level}&task=1`} className={task === "1" ? "chip-active" : "chip"}>Task 1 charts</Link>
        </div>
        <ul className="divide-y divide-slate-100">
          {list.map((t) => (
            <li key={t.id}>
              <form method="post" action={`/api/writing/coach/new?q=${t.id}&level=${level}`}>
                <button className="flex w-full items-center gap-3 py-3 text-left hover:text-indigo-700">
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="text-xs text-slate-500">{"data" in t ? t.type : T2_TYPE_LABELS[t.type]}{used.has(t.id) ? " · done before" : ""}</span>
                    <span className="line-clamp-2">{"data" in t ? t.title : t.prompt}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-indigo-700">Start →</span>
                </button>
              </form>
            </li>
          ))}
        </ul>
      </More>
    </div>
  );
}
