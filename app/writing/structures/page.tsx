import Link from "next/link";
import { PageHeader } from "@/components/page";
import { T2_STRUCTURES, T1_STRUCTURE } from "@/lib/structures";
import { resolvedSamples } from "@/lib/samples";

export default function StructuresPage() {
  const samples = resolvedSamples();
  const sampleFor = (type: string) => samples.find((x) => x.task === 2 && x.question.type === type);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader
        title="How to structure your writing"
        back={{ href: "/writing", label: "Writing" }}
        subtitle="Plan for 3–5 minutes before every essay: work out the question type, decide your opinion, and write one line per paragraph. Aim for about 270–300 words in Task 2 and 170–190 in Task 1."
      />
      <nav className="flex flex-wrap gap-1.5 text-sm">
        {T2_STRUCTURES.map((s) => <a key={s.id} href={`#${s.id}`} className="chip">{s.name.split(" (")[0]}</a>)}
        <a href="#task1" className="chip">Task 1</a>
      </nav>
      {T2_STRUCTURES.map((s) => (
        <section key={s.id} id={s.id} className="card scroll-mt-16 space-y-2">
          <h2 className="h2">{s.name}</h2>
          <p className="text-sm text-slate-600"><b>Recognise it:</b> {s.recognise}</p>
          <ol className="space-y-1 text-sm">
            {s.paragraphs.map((p) => <li key={p.name}><b>{p.name}:</b> {p.content}</li>)}
          </ol>
          <p className="text-sm"><b>Useful phrases:</b> {s.phrases.map((p) => <span key={p} className="mr-1 inline-block rounded bg-indigo-50 px-1.5 italic">{p}</span>)}</p>
          <p className="text-sm text-red-800"><b>Traps:</b> {s.traps.join(" · ")}</p>
          <div className="flex flex-wrap gap-x-4 text-sm">
            <Link className="text-indigo-700 hover:underline" href={`/writing?task=2&type=${s.id}`}>Practise this type →</Link>
            {sampleFor(s.id) && <Link className="text-indigo-700 hover:underline" href={`/writing/samples/${sampleFor(s.id)!.sample.id}`}>Read a Band 8+ sample →</Link>}
          </div>
        </section>
      ))}
      <section id="task1" className="card scroll-mt-16 space-y-2">
        <h2 className="h2">Task 1 report (Academic)</h2>
        <ol className="space-y-1 text-sm">{T1_STRUCTURE.paragraphs.map((p) => <li key={p.name}><b>{p.name}:</b> {p.content}</li>)}</ol>
        <ul className="space-y-1 text-sm">{T1_STRUCTURE.byType.map((t) => <li key={t.type}><b>{t.type}:</b> {t.tip}</li>)}</ul>
        <p className="text-sm text-red-800"><b>Traps:</b> {T1_STRUCTURE.traps.join(" · ")}</p>
        <div className="flex flex-wrap gap-x-4 text-sm">
          <Link className="text-indigo-700 hover:underline" href="/vocab?topic=task1_trends">Task 1 language deck →</Link>
          <Link className="text-indigo-700 hover:underline" href="/writing/samples">Band 8+ Task 1 samples →</Link>
        </div>
      </section>
    </div>
  );
}
