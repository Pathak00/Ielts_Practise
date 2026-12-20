"use client";
import { useEffect, useRef, useState } from "react";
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

/**
 * Timed Writing test.
 * - typed: the computer-delivered layout. Question on the left, answer box on the right, a word count,
 *   one clock for both tasks, Part 1 / Part 2 switcher at the bottom, auto-submit when time is up.
 *   The text is saved in this browser as you type, so a refresh or a closed tab doesn't lose it.
 * - hand: write on paper, then photograph the pages.
 */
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
  const typed = mode === "typed";
  const draftKey = `writing-draft:${t1?.id ?? "-"}:${t2?.id ?? "-"}:${mockId ?? "-"}`;
  const [started, setStarted] = useState(false);
  const [view, setView] = useState<1 | 2>(t1 ? 1 : 2);
  const [a1, setA1] = useState("");
  const [a2, setA2] = useState("");
  const [restored, setRestored] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const doneRef = useRef(false);
  const router = useRouter();
  const timer = useCountdown(total, started && !busy, () => {
    if (typed && !doneRef.current) finish();
  });

  // restore a saved draft (typed only)
  useEffect(() => {
    if (!typed) return;
    try {
      const d = JSON.parse(localStorage.getItem(draftKey) ?? "null") as { a1?: string; a2?: string } | null;
      if (d && (d.a1?.trim() || d.a2?.trim())) {
        setA1(d.a1 ?? "");
        setA2(d.a2 ?? "");
        setRestored(true);
      }
    } catch {
      /* ignore */
    }
  }, [draftKey, typed]);

  // save as you type
  useEffect(() => {
    if (!typed || doneRef.current) return;
    if (!a1 && !a2) return;
    try {
      localStorage.setItem(draftKey, JSON.stringify({ a1, a2, at: Date.now() }));
    } catch {
      /* storage full or blocked: nothing to do */
    }
  }, [a1, a2, draftKey, typed]);

  // warn before leaving with unsent work
  useEffect(() => {
    if (!started) return;
    const h = (e: BeforeUnloadEvent) => {
      if (doneRef.current) return;
      e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [started]);

  async function finish() {
    if (doneRef.current) return;
    doneRef.current = true;
    setBusy(true);
    try {
      const tasks = [
        ...(t1 ? [{ task: 1 as const, contentId: t1.id, answer: typed ? a1 : "", ...(isBook(t1) ? { promptText: t1.prompt, visualDescription: t1.chartNotes } : {}) }] : []),
        ...(t2 ? [{ task: 2 as const, contentId: t2.id, answer: typed ? a2 : "", ...(isBook(t2) ? { promptText: t2.prompt } : {}) }] : []),
      ];
      const { id } = await postJson<{ id: number }>("/api/writing/attempt", { mode, tasks, title, durationSec: timer.elapsed, kind: mockId ? "mock" : "drill", mockId });
      if (typed) localStorage.removeItem(draftKey);
      router.push(`/writing/attempt/${id}${mockId ? `?mock=${mockId}` : ""}`);
    } catch (e) {
      doneRef.current = false;
      setErr(String(e));
      setBusy(false);
    }
  }

  const both = Boolean(t1 && t2);

  const t1Prompt = t1 && (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase text-slate-500">Writing Task 1 · You should spend about 20 minutes on this task.</div>
      <p className="whitespace-pre-line font-medium">{t1.prompt}</p>
      <p className="text-sm">Write at least 150 words.</p>
      {isBook(t1) ? (
        <p className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sm">📘 The chart is in your book: {t1.book}, Writing Task 1.</p>
      ) : (
        <div className="rounded-lg border border-slate-200 p-2"><Visual data={t1.data} title={t1.title} /></div>
      )}
    </div>
  );
  const t2Prompt = t2 && (
    <div className="space-y-3">
      <div className="text-xs font-semibold uppercase text-slate-500">Writing Task 2 · You should spend about 40 minutes on this task.</div>
      <p className="text-sm">Write about the following topic:</p>
      <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 font-medium">{t2.prompt}</p>
      <p className="text-sm">Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.</p>
    </div>
  );

  /* ---------- computer-delivered layout ---------- */
  if (typed) {
    const value = view === 1 ? a1 : a2;
    const setValue = view === 1 ? setA1 : setA2;
    const min = view === 1 ? 150 : 250;
    const wc = countWords(value);
    return (
      <div className="-mx-4 -mt-4 flex flex-col md:h-[calc(100vh-49px)]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
          <div className="min-w-0">
            <div className="truncate font-semibold">{title ?? "Writing"}</div>
            <div className="text-xs text-slate-500">Computer-delivered test · {both ? "60 minutes for both parts (about 20 + 40)" : t1 ? "20 minutes" : "40 minutes"}</div>
          </div>
          <div className="flex items-center gap-2">
            <TimerDisplay left={timer.left} total={total} />
            {started && (
              <button className="btn-primary" disabled={busy} onClick={finish}>{busy ? "Submitting…" : "Submit →"}</button>
            )}
          </div>
        </div>
        <ErrorBox error={err} />

        {!started ? (
          <div className="mx-auto my-8 max-w-xl space-y-4 px-4">
            <div className="card space-y-2 text-sm">
              <div className="font-semibold">⌨️ Computer-delivered Writing</div>
              <ul className="list-disc space-y-1 pl-5 text-slate-700">
                <li>The question is on the left, your answer box on the right. The word count updates as you type.</li>
                {both && <li>Switch between <b>Part 1</b> and <b>Part 2</b> with the buttons at the bottom. One clock runs for both.</li>}
                <li>No spell-check, like the real test. Copy, cut and paste work.</li>
                <li>When the time is up your answers are submitted automatically.</li>
                <li>Your text is saved in this browser as you type, so refreshing the page won&apos;t lose it.</li>
              </ul>
              {restored && <p className="rounded-lg bg-emerald-50 p-2 text-emerald-900">Your unfinished draft from last time has been restored.</p>}
            </div>
            <button className="btn-primary btn-lg w-full" onClick={() => setStarted(true)}>▶ Start the test</button>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 md:grid-cols-2">
            <div className="overflow-y-auto border-r border-slate-200 bg-white px-5 py-4">{view === 1 ? t1Prompt : t2Prompt}</div>
            <div className="flex min-h-[55vh] flex-col bg-slate-50 px-5 py-4">
              <textarea
                className="input min-h-0 flex-1 resize-none font-serif text-base leading-7"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder="Type your answer here…"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                autoComplete="off"
                autoFocus
              />
              <div className={`mt-1 text-right text-sm ${wc < min ? "text-amber-700" : "text-emerald-700"}`}>Word count: {wc}</div>
            </div>
          </div>
        )}

        {started && both && (
          <div className="sticky bottom-14 z-10 flex gap-2 border-t border-slate-200 bg-white px-3 py-2 md:bottom-0">
            {([1, 2] as const).map((p) => {
              const w = countWords(p === 1 ? a1 : a2);
              return (
                <button key={p} onClick={() => setView(p)} className={`rounded-lg border px-4 py-1.5 text-sm font-semibold ${view === p ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white text-slate-700"}`}>
                  Part {p} <span className={`ml-1 text-xs font-normal ${view === p ? "text-indigo-100" : "text-slate-500"}`}>{w} words</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  /* ---------- paper ---------- */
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
            <button className="btn-primary" disabled={busy} onClick={finish}>I&apos;ve finished — upload photos →</button>
          )}
        </div>
      </div>
      <ErrorBox error={err} />
      {!started && (
        <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm">
          ✍️ <b>Handwriting mode.</b> Get lined paper and a pencil. Start the timer and write your answer{both ? "s" : ""} on paper. Write your word count at the end. When done, tap the button and photograph your sheets (1–3 photos per task).
        </div>
      )}
      {view === 1 && t1 && <div className="card">{t1Prompt}</div>}
      {view === 2 && t2 && <div className="card">{t2Prompt}</div>}
    </div>
  );
}
