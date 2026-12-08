"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Task1, Task2 } from "@/lib/content-schemas";
import { Visual } from "@/components/charts";
import { useCountdown, TimerDisplay, postJson, ErrorBox } from "@/components/ui";
import { countWords } from "@/lib/prompts";

/** A task whose question was typed in from a Cambridge book (the app has no copy of it). */
export interface BookTask {
  id: string;
  prompt: string;
  /** "Cambridge IELTS 19, Test 2" */
  book: string;
  /** Task 1: the user's notes on the chart, passed to the marker. */
  chartNotes?: string;
}
const isBook = (t: Task1 | Task2 | BookTask): t is BookTask => "book" in t;

export default function WritingExam({
  t1,
  t2,
  mode,
  mockId,
  title,
}: {
  t1?: Task1 | BookTask;
  t2?: Task2 | BookTask;
  mode: "hand" | "typed";
  mockId?: number;
  title?: string;
}) {
  const total = (t1 ? 20 : 0) * 60 + (t2 ? 40 : 0) * 60;
  const [started, setStarted] = useState(false);
  const [view, setView] = useState<1 | 2>(t1 ? 1 : 2);
  const [a1, setA1] = useState("");
  const [a2, setA2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const timer = useCountdown(total, started && !busy);

  async function finish() {
    setBusy(true);
    try {
      const tasks = [
        ...(t1 ? [{ task: 1 as const, contentId: t1.id, answer: mode === "typed" ? a1 : "", ...(isBook(t1) ? { promptText: t1.prompt, visualDescription: t1.chartNotes } : {}) }] : []),
        ...(t2 ? [{ task: 2 as const, contentId: t2.id, answer: mode === "typed" ? a2 : "", ...(isBook(t2) ? { promptText: t2.prompt } : {}) }] : []),
      ];
      const { id } = await postJson<{ id: number }>("/api/writing/attempt", { mode, tasks, title, durationSec: timer.elapsed, kind: mockId ? "mock" : "drill", mockId });
      router.push(`/writing/attempt/${id}${mockId ? `?mock=${mockId}` : ""}`);
    } catch (e) {
      setErr(String(e));
      setBusy(false);
    }
  }

  const both = Boolean(t1 && t2);
  return (
    <div className="space-y-3">
      <div className="sticky top-12 z-20 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white/95 p-2 backdrop-blur">
        <div className="flex gap-1">
          {t1 && <button className={view === 1 ? "btn-primary" : "btn-secondary"} onClick={() => setView(1)}>Task 1</button>}
          {t2 && <button className={view === 2 ? "btn-primary" : "btn-secondary"} onClick={() => setView(2)}>Task 2</button>}
        </div>
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-slate-500 sm:inline">{both ? "60 min · suggest T1 20 / T2 40" : t1 ? "20 min" : "40 min"}</span>
          <TimerDisplay left={timer.left} total={total} />
          {!started ? (
            <button className="btn-primary" onClick={() => setStarted(true)}>▶ Start timer</button>
          ) : (
            <button className="btn-primary" disabled={busy} onClick={finish}>{mode === "hand" ? "I've finished — upload photos →" : "Submit →"}</button>
          )}
        </div>
      </div>
      <ErrorBox error={err} />
      {mode === "hand" && !started && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
          ✍️ <b>Handwriting mode.</b> Get lined paper and a pencil. Start the timer and write your answer{both ? "s" : ""} on paper. Write your word count at the end. When done, tap the button and photograph your sheets (1–3 photos per task).
        </div>
      )}

      {view === 1 && t1 && (
        <div className="card space-y-3">
          <div className="text-xs font-semibold uppercase text-slate-500">Writing Task 1 · You should spend about 20 minutes on this task.</div>
          <p className="whitespace-pre-line font-medium">{t1.prompt}</p>
          <p className="text-sm">Write at least 150 words.</p>
          {isBook(t1) ? (
            <p className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm">📘 The chart is in your book: {t1.book}, Writing Task 1.</p>
          ) : (
            <div className="rounded-lg border border-slate-200 p-2"><Visual data={t1.data} title={t1.title} /></div>
          )}
          {mode === "typed" && <Answer value={a1} onChange={setA1} min={150} disabled={!started} />}
        </div>
      )}
      {view === 2 && t2 && (
        <div className="card space-y-3">
          <div className="text-xs font-semibold uppercase text-slate-500">Writing Task 2 · You should spend about 40 minutes on this task.</div>
          <p className="text-sm">Write about the following topic:</p>
          <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 font-medium">{t2.prompt}</p>
          <p className="text-sm">Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.</p>
          {mode === "typed" && <Answer value={a2} onChange={setA2} min={250} disabled={!started} />}
        </div>
      )}
    </div>
  );
}

function Answer({ value, onChange, min, disabled }: { value: string; onChange: (s: string) => void; min: number; disabled: boolean }) {
  const wc = countWords(value);
  return (
    <div>
      <textarea
        className="input min-h-[45vh] font-serif text-base leading-7"
        value={value}
        disabled={disabled}
        placeholder={disabled ? "Start the timer to begin typing" : "Type your answer…"}
        spellCheck={false}
        autoCorrect="off"
        onChange={(e) => onChange(e.target.value)}
      />
      <div className={`mt-1 text-right text-sm ${wc < min ? "text-amber-700" : "text-emerald-700"}`}>Words: {wc} / {min}</div>
    </div>
  );
}
