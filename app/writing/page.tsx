import Link from "next/link";
import { getTask1, getTask2 } from "@/lib/content";
import { usedContentIds } from "@/lib/data";
import { T2_TYPES, T2_TYPE_LABELS, T1_TYPES } from "@/lib/content-schemas";

export const dynamic = "force-dynamic";

const T1_LABEL: Record<string, string> = { line: "Line graph", bar: "Bar chart", pie: "Pie chart", table: "Table", mixed: "Mixed", process: "Process", map: "Maps" };

export default async function WritingPage({ searchParams }: { searchParams: Promise<{ task?: string; type?: string }> }) {
  const sp = await searchParams;
  const task = sp.task === "1" ? "1" : sp.task === "both" ? "both" : "2";
  const used = usedContentIds();
  const t1 = getTask1();
  const t2 = getTask2();
  const fresh = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => (used.get(a.id) ?? "").localeCompare(used.get(b.id) ?? ""))[0];
  const f1 = fresh(t1);
  const f2 = fresh(t2);
  const t1f = sp.type && task === "1" ? t1.filter((t) => t.type === sp.type) : t1;
  const t2f = sp.type && task === "2" ? t2.filter((t) => t.type === sp.type) : t2;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Writing</h1>
        <div className="flex gap-2">
          <Link href="/writing/history" className="btn-secondary">History & feedback</Link>
          <Link href="/writing/structures" className="btn-secondary">Structures</Link>
        </div>
      </div>
      <p className="muted">Your real test is <b>handwritten on paper</b>, so handwriting mode is the default: write on paper under the timer, then photograph your sheets.</p>

      <div className="card space-y-3">
        <h2 className="h2">Quick start (least-recently-used prompts)</h2>
        <div className="flex flex-wrap gap-2">
          {f2 && <Link className="btn-primary" href={`/writing/exam?t2=${f2.id}&mode=hand`}>✍️ Task 2 · 40 min</Link>}
          {f1 && <Link className="btn-primary" href={`/writing/exam?t1=${f1.id}&mode=hand`}>✍️ Task 1 · 20 min</Link>}
          {f1 && f2 && <Link className="btn-primary" href={`/writing/exam?t1=${f1.id}&t2=${f2.id}&mode=hand`}>✍️ Both tasks · 60 min</Link>}
          {f2 && <Link className="btn-secondary" href={`/writing/exam?t2=${f2.id}&mode=typed`}>⌨️ Task 2 typed</Link>}
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        {[["2", "Task 2 prompts"], ["1", "Task 1 visuals"]].map(([k, l]) => (
          <Link key={k} href={`/writing?task=${k}`} className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${task === k || (task === "both" && k === "2") ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"}`}>{l}</Link>
        ))}
      </div>

      {task !== "1" ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            <Link href="/writing?task=2" className={`tag ${!sp.type ? "bg-blue-600 text-white" : "bg-slate-100"}`}>All</Link>
            {T2_TYPES.map((t) => (
              <Link key={t} href={`/writing?task=2&type=${t}`} className={`tag ${sp.type === t ? "bg-blue-600 text-white" : "bg-slate-100"}`}>{T2_TYPE_LABELS[t]}</Link>
            ))}
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {t2f.map((t) => (
              <li key={t.id} className="card flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <b>{t.id}</b> · {T2_TYPE_LABELS[t.type]} · {t.topic}
                  {used.has(t.id) && <span className="tag-approx">done</span>}
                </div>
                <p className="line-clamp-4 text-sm">{t.prompt}</p>
                <div className="mt-auto flex gap-2">
                  <Link className="btn-primary" href={`/writing/exam?t2=${t.id}&mode=hand`}>Handwritten</Link>
                  <Link className="btn-secondary" href={`/writing/exam?t2=${t.id}&mode=typed`}>Typed</Link>
                </div>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            <Link href="/writing?task=1" className={`tag ${!sp.type ? "bg-blue-600 text-white" : "bg-slate-100"}`}>All</Link>
            {T1_TYPES.map((t) => (
              <Link key={t} href={`/writing?task=1&type=${t}`} className={`tag ${sp.type === t ? "bg-blue-600 text-white" : "bg-slate-100"}`}>{T1_LABEL[t]}</Link>
            ))}
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {t1f.map((t) => (
              <li key={t.id} className="card flex flex-col gap-2">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <b>{t.id}</b> · {T1_LABEL[t.type]}
                  {used.has(t.id) && <span className="tag-approx">done</span>}
                </div>
                <p className="text-sm font-medium">{t.title}</p>
                <div className="mt-auto flex gap-2">
                  <Link className="btn-primary" href={`/writing/exam?t1=${t.id}&mode=hand`}>Handwritten</Link>
                  <Link className="btn-secondary" href={`/writing/exam?t1=${t.id}&mode=typed`}>Typed</Link>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
