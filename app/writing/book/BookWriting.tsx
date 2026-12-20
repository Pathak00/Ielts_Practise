"use client";
import { useState } from "react";
import { BookPicker, useSaved } from "@/components/book-picker";
import { camId, camLabel } from "@/lib/cambridge-plan";
import WritingExam from "../exam/WritingExam";

interface Q { t1: string; chart: string; t2: string }

export default function BookWriting({ initialBook, initialTest, initialMode }: { initialBook: number; initialTest: number; initialMode: "hand" | "typed" }) {
  const [book, setBook] = useState(initialBook);
  const [test, setTest] = useState(initialTest);
  const [q, setQ] = useSaved<Q>(`book:writing:${book}:${test}`, () => ({ t1: "", chart: "", t2: "" }));
  const [which, setWhich] = useState<"both" | "1" | "2">("both");
  const [mode, setMode] = useState<"hand" | "typed">(initialMode);
  const [started, setStarted] = useState(false);
  const label = camLabel(book, test);
  const id = camId(book, test, "writing");
  const need1 = which !== "2";
  const need2 = which !== "1";
  const ok = (!need1 || q.t1.trim().length > 20) && (!need2 || q.t2.trim().length > 20);

  if (started)
    return (
      <WritingExam
        t1={need1 ? { id, prompt: q.t1.trim(), book: label, chartNotes: q.chart.trim() || undefined } : undefined}
        t2={need2 ? { id, prompt: q.t2.trim(), book: label } : undefined}
        mode={mode}
        title={`${label}: Writing${which === "both" ? "" : ` Task ${which}`}`}
      />
    );

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <BookPicker book={book} test={test} onChange={(b, t) => { setBook(b); setTest(t); }} />
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Tasks</label>
            <select className="input" value={which} onChange={(e) => setWhich(e.target.value as typeof which)}>
              <option value="both">Both tasks · 60 min</option>
              <option value="1">Task 1 only · 20 min</option>
              <option value="2">Task 2 only · 40 min</option>
            </select>
          </div>
          <div>
            <label className="label">Write on</label>
            <select className="input" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
              <option value="hand">Paper (photograph it afterwards)</option>
              <option value="typed">Computer (as in the computer test)</option>
            </select>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Open <b>{label}</b> at the Writing section. Copy the questions below; they are saved on this device, so you only type them once.
        </p>
      </section>

      {need1 && (
        <section className="card space-y-2">
          <h2 className="h2">Task 1 question</h2>
          <textarea className="input h-24" placeholder="The chart below shows … Summarise the information by selecting and reporting the main features, and make comparisons where relevant." value={q.t1} onChange={(e) => setQ({ ...q, t1: e.target.value })} />
          <label className="label">Key facts from the chart (optional, helps the marking)</label>
          <textarea
            className="input h-20 text-sm"
            placeholder={"e.g. Coal 40% → 25% (2000–2020); wind 2% → 18%; nuclear steady at about 20%."}
            value={q.chart}
            onChange={(e) => setQ({ ...q, chart: e.target.value })}
          />
          <p className="text-xs text-slate-500">Without these, the marker can&apos;t check your figures and judges only your overview, organisation and comparisons.</p>
        </section>
      )}
      {need2 && (
        <section className="card space-y-2">
          <h2 className="h2">Task 2 question</h2>
          <textarea className="input h-28" placeholder="Some people believe that … To what extent do you agree or disagree?" value={q.t2} onChange={(e) => setQ({ ...q, t2: e.target.value })} />
        </section>
      )}

      <button className="btn-primary btn-lg" disabled={!ok} onClick={() => setStarted(true)}>
        Go to the exam screen →
      </button>
      {!ok && <p className="muted">Type the question{which === "both" ? "s" : ""} first.</p>}
    </div>
  );
}
