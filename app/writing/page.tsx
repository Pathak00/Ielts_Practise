import Link from "next/link";
import { getTask1, getTask2 } from "@/lib/content";
import { usedContentIds } from "@/lib/data";
import { T2_TYPES, T2_TYPE_LABELS, T1_TYPES } from "@/lib/content-schemas";
import { PageHeader, ActionCard, More } from "@/components/page";
import { defaultWritingMode } from "@/lib/settings";

export const dynamic = "force-dynamic";

const T1_LABEL: Record<string, string> = { line: "Line graph", bar: "Bar chart", pie: "Pie chart", table: "Table", mixed: "Two charts", process: "Process", diagram: "How it works", map: "Maps" };

export default async function WritingPage({ searchParams }: { searchParams: Promise<{ task?: string; type?: string; mode?: string }> }) {
  const sp = await searchParams;
  const examMode = defaultWritingMode();
  const mode = sp.mode === "typed" || sp.mode === "hand" ? sp.mode : examMode;
  const task = sp.task === "1" ? "1" : "2";
  const used = usedContentIds();
  const t1 = getTask1();
  const t2 = getTask2();
  const t1f = sp.type && task === "1" ? t1.filter((t) => t.type === sp.type) : t1;
  const t2f = sp.type && task === "2" ? t2.filter((t) => t.type === sp.type) : t2;
  const q = (o: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { task, type: sp.type, mode, ...o };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "mode" && v === examMode) && !(k === "task" && v === "2")) p.set(k, v);
    const s = p.toString();
    return `/writing${s ? `?${s}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Writing"
        subtitle={examMode === "typed" ? "Your exam is on a computer, so practise by typing: the question on the left, your answer on the right, with a word count. Submit to get it marked." : "In your exam you write by hand, so practise on paper. Start the timer, write, then take photos of your pages to get them marked."}
        actions={
          <>
            <Link href="/writing/history" className="btn-secondary">📄 My essays & feedback</Link>
            <Link href="/writing/structures" className="btn-secondary">🧱 How to structure</Link>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500">I&apos;ll write</span>
        <div className="inline-flex rounded-full bg-slate-200/70 p-1">
          <Link href={q({ mode: "hand" })} className={`rounded-full px-3 py-1 font-medium ${mode === "hand" ? "bg-white shadow-sm" : "text-slate-600"}`}>✍️ on paper</Link>
          <Link href={q({ mode: "typed" })} className={`rounded-full px-3 py-1 font-medium ${mode === "typed" ? "bg-white shadow-sm" : "text-slate-600"}`}>⌨️ by typing</Link>
        </div>
        {mode === examMode && <span className="text-xs text-slate-500">Recommended: it&apos;s how your exam works</span>}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <ActionCard href={`/writing/start?task=2&mode=${mode}`} icon="📝" title="Task 2 essay" meta="40 min · 250+ words" highlight cta="Start a new essay">
          Give your opinion on a topic. Worth twice as much as Task 1.
        </ActionCard>
        <ActionCard href={`/writing/start?task=1&mode=${mode}`} icon="📊" title="Task 1 report" meta="20 min · 150+ words" cta="Start a new report">
          Describe a chart, table, process or map.
        </ActionCard>
        <ActionCard href={`/writing/start?task=both&mode=${mode}`} icon="⏱️" title="Full Writing test" meta="60 min · both tasks" cta="Start the full test">
          Both tasks back to back, exactly like the exam.
        </ActionCard>
      </div>
      <p className="muted -mt-2">Each button picks a question you haven&apos;t done recently.</p>

      <Link href="/writing/coach" className="card flex items-center gap-4 border-2 border-indigo-200 bg-indigo-50/60 hover:border-indigo-300">
        <span className="text-3xl">🧠</span>
        <span className="flex-1">
          <span className="block font-semibold">Think mode: build your answer sentence by sentence</span>
          <span className="block text-sm text-slate-600">No timer. I ask questions about each sentence until you make it stronger yourself. I never write it for you.</span>
        </span>
        <span className="font-semibold text-indigo-700">Open →</span>
      </Link>

      <Link href="/writing/book" className="card flex items-center gap-4 border-2 border-amber-200 bg-amber-50/60 hover:border-amber-300">
        <span className="text-3xl">📕</span>
        <span className="flex-1">
          <span className="block font-semibold">Have a Cambridge IELTS book? Do its Writing test here</span>
          <span className="block text-sm text-slate-600">Type the two questions from the book, write under exam timing, and get marked like any other essay.</span>
        </span>
        <span className="font-semibold text-amber-800">Open →</span>
      </Link>

      <More title="Or choose a specific question" hint={`${t2.length} essay questions · ${t1.length} charts`} open={!!sp.type || sp.task === "1"}>
        <div className="mb-4 flex gap-1 border-b border-slate-200">
          {[["2", "Task 2 essays"], ["1", "Task 1 charts"]].map(([k, l]) => (
            <Link key={k} href={q({ task: k, type: undefined })} className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${task === k ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500"}`}>{l}</Link>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap gap-2">
          <Link href={q({ type: undefined })} className={!sp.type ? "chip-active" : "chip"}>All</Link>
          {(task === "2" ? T2_TYPES : T1_TYPES).map((t) => (
            <Link key={t} href={q({ type: t })} className={sp.type === t ? "chip-active" : "chip"}>
              {task === "2" ? T2_TYPE_LABELS[t as (typeof T2_TYPES)[number]] : T1_LABEL[t]}
            </Link>
          ))}
        </div>
        <ul className="divide-y divide-slate-100">
          {(task === "2" ? t2f : t1f).map((t) => (
            <li key={t.id}>
              <Link href={`/writing/exam?${task === "2" ? "t2" : "t1"}=${t.id}&mode=${mode}`} className="group flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="mb-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-medium text-indigo-700">{"prompt" in t && task === "2" ? T2_TYPE_LABELS[(t as (typeof t2)[number]).type] : T1_LABEL[(t as (typeof t1)[number]).type]}</span>
                    {used.has(t.id) && <span className="tag-done">✓ done</span>}
                  </div>
                  <p className="line-clamp-2 text-sm text-slate-800 group-hover:text-indigo-700">{task === "2" ? (t as (typeof t2)[number]).prompt : (t as (typeof t1)[number]).title}</p>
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
