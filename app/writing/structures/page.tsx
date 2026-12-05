import Link from "next/link";
import { T2_STRUCTURES, T1_STRUCTURE } from "@/lib/structures";

export default function StructuresPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="h1">Essay & report structures</h1>
        <Link href="/writing" className="btn-secondary">Writing practice</Link>
      </div>
      <p className="muted">Spend 3–5 minutes planning every Task 2: identify the type, take a position, write one line per paragraph. Target ≈ 270–300 words for Task 2 and ≈ 170–190 for Task 1.</p>
      <nav className="flex flex-wrap gap-1.5 text-sm">
        {T2_STRUCTURES.map((s) => <a key={s.id} href={`#${s.id}`} className="tag bg-slate-100 hover:bg-slate-200">{s.name.split(" (")[0]}</a>)}
        <a href="#task1" className="tag bg-slate-100 hover:bg-slate-200">Task 1</a>
      </nav>
      {T2_STRUCTURES.map((s) => (
        <section key={s.id} id={s.id} className="card scroll-mt-16 space-y-2">
          <h2 className="h2">{s.name}</h2>
          <p className="text-sm text-slate-600"><b>Recognise it:</b> {s.recognise}</p>
          <ol className="space-y-1 text-sm">
            {s.paragraphs.map((p) => <li key={p.name}><b>{p.name}:</b> {p.content}</li>)}
          </ol>
          <p className="text-sm"><b>Useful phrases:</b> {s.phrases.map((p) => <span key={p} className="mr-1 inline-block rounded bg-blue-50 px-1.5 italic">{p}</span>)}</p>
          <p className="text-sm text-red-800"><b>Traps:</b> {s.traps.join(" · ")}</p>
          <Link className="text-sm text-blue-700 hover:underline" href={`/writing?task=2&type=${s.id}`}>Practise this type →</Link>
        </section>
      ))}
      <section id="task1" className="card scroll-mt-16 space-y-2">
        <h2 className="h2">Task 1 report (Academic)</h2>
        <ol className="space-y-1 text-sm">{T1_STRUCTURE.paragraphs.map((p) => <li key={p.name}><b>{p.name}:</b> {p.content}</li>)}</ol>
        <ul className="space-y-1 text-sm">{T1_STRUCTURE.byType.map((t) => <li key={t.type}><b>{t.type}:</b> {t.tip}</li>)}</ul>
        <p className="text-sm text-red-800"><b>Traps:</b> {T1_STRUCTURE.traps.join(" · ")}</p>
        <Link className="text-sm text-blue-700 hover:underline" href="/vocab?topic=task1_trends">Task 1 language deck →</Link>
      </section>
    </div>
  );
}
