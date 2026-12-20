"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ClientPassage, QResult } from "@/lib/reading";
import { READING_TYPE_LABELS, type ReadingType } from "@/lib/content-schemas";
import { useCountdown, TimerDisplay, postJson, ErrorBox, Band } from "@/components/ui";
import { QuestionSetView, type Answers } from "@/components/questions";
import { formatBand } from "@/lib/scoring";
import { passageIntro, qRange } from "@/lib/cambridge";
import { Rich } from "@/components/questions";

type Range = [number, number];

interface Result {
  attemptId: number;
  correct: number;
  total: number;
  pct: number;
  band: number;
  results: QResult[];
}

function charOffset(container: Node, node: Node, offset: number): number {
  const r = document.createRange();
  r.setStart(container, 0);
  r.setEnd(node, offset);
  return r.toString().length;
}

function findCI(text: string, needle: string): number {
  const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase();
  return norm(text).indexOf(norm(needle));
}

/**
 * One passage (drill) or a full test (three passages, Part 1–3 tabs, questions 1–40).
 * `test` set = full test: submits to /api/reading/test.
 */
export default function ReadingTest({
  passages,
  minutes,
  reasons,
  mockId,
  test,
  computer = true,
}: {
  passages: ClientPassage[];
  minutes: number;
  reasons: string[];
  mockId?: number;
  test?: { id: string; title: string };
  /** Computer-delivered wording (no answer sheet). */
  computer?: boolean;
}) {
  const [answers, setAnswers] = useState<Answers>({});
  const [flags, setFlags] = useState<Set<number>>(new Set());
  const [hl, setHl] = useState<Record<string, Range[]>>({});
  const [pi, setPi] = useState(0);
  const [current, setCurrent] = useState<number>(passages[0].questionSets[0].questions[0].n);
  const [tab, setTab] = useState<"passage" | "questions">("passage");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [started] = useState(() => Date.now());
  const [focusEvidence, setFocusEvidence] = useState<number | null>(null);
  const submittedRef = useRef(false);
  const qPane = useRef<HTMLDivElement>(null);
  const passage = passages[pi];

  const allQ = useMemo(
    () =>
      passages.flatMap((p, idx) =>
        p.questionSets.flatMap((s) =>
          s.questions.flatMap((q) => (q.selectCount ? Array.from({ length: q.selectCount }, (_, i) => ({ n: q.n + i, base: q.n, pi: idx })) : [{ n: q.n, base: q.n, pi: idx }])),
        ),
      ),
    [passages],
  );

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setBusy(true);
    try {
      const durationSec = (Date.now() - started) / 1000;
      const r = test
        ? await postJson<Result>("/api/reading/test", { testId: test.id, answers, durationSec, mockId })
        : await postJson<Result>("/api/reading/submit", { passageId: passages[0].id, setIds: passages[0].questionSets.map((s) => s.id), answers, durationSec, mockId });
      setResult(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      submittedRef.current = false;
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }, [answers, passages, started, mockId, test]);

  const timer = useCountdown(minutes * 60, !result, () => {
    if (!submittedRef.current) submit();
  });

  const setAns = (n: number, v: string | string[]) => setAnswers((a) => ({ ...a, [n]: v }));
  const answered = (n: number, base: number) => {
    const v = answers[base];
    if (Array.isArray(v)) return v.length > n - base;
    return Boolean(v && String(v).trim());
  };

  /* ---------- highlighting ---------- */
  const addHighlightFromSelection = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const startEl = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement) as HTMLElement | null;
    const para = startEl?.closest("[data-para]") as HTMLElement | null;
    if (!para || !para.contains(range.endContainer)) return; // single paragraph only
    const s = charOffset(para, range.startContainer, range.startOffset);
    const e = charOffset(para, range.endContainer, range.endOffset);
    if (e - s < 1) return;
    const key = para.dataset.para!;
    setHl((h) => ({ ...h, [key]: [...(h[key] ?? []), [s, e]] }));
    sel.removeAllRanges();
  }, []);

  /** Evidence locations, keyed "passageIndex:paragraphLabel". */
  const evidence = useMemo(() => {
    const m: Record<string, { s: number; e: number; n: number }[]> = {};
    const where: Record<number, number> = {};
    if (!result) return { m, where };
    for (const r of result.results) {
      outer: for (let idx = 0; idx < passages.length; idx++) {
        if (!passages[idx].questionSets.some((s) => s.questions.some((q) => q.n === r.n))) continue;
        for (const p of passages[idx].paragraphs) {
          const i = findCI(p.text, r.evidence);
          if (i >= 0) {
            (m[`${idx}:${p.label}`] ??= []).push({ s: i, e: i + r.evidence.length, n: r.n });
            where[r.n] = idx;
            break outer;
          }
        }
      }
    }
    return { m, where };
  }, [result, passages]);

  useEffect(() => {
    if (focusEvidence === null) return;
    const idx = evidence.where[focusEvidence];
    if (idx !== undefined) setPi(idx);
    setTab("passage");
    const t = setTimeout(() => document.getElementById(`ev-${focusEvidence}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    return () => clearTimeout(t);
  }, [focusEvidence, evidence]);

  function renderPara(key: string, text: string) {
    const flagsArr = new Array(text.length).fill(0) as number[];
    const marks: (number | null)[] = new Array(text.length).fill(null);
    for (const [s, e] of hl[key] ?? []) for (let i = s; i < e && i < text.length; i++) flagsArr[i] |= 1;
    for (const ev of evidence.m[key] ?? [])
      for (let i = ev.s; i < ev.e; i++) {
        flagsArr[i] |= ev.n === focusEvidence ? 4 : 2;
        if (marks[i] === null) marks[i] = ev.n;
      }
    const segs: { t: string; f: number; start: number; ev: number | null }[] = [];
    for (let i = 0; i < text.length; i++) {
      const last = segs[segs.length - 1];
      if (last && last.f === flagsArr[i] && last.ev === marks[i]) last.t += text[i];
      else segs.push({ t: text[i], f: flagsArr[i], start: i, ev: marks[i] });
    }
    const seenEv = new Set<number>();
    return segs.map((sg, i) => {
      if (!sg.f) return <span key={i}>{sg.t}</span>;
      const cls = sg.f & 4 ? "bg-emerald-300" : sg.f & 2 ? "bg-emerald-100 underline decoration-emerald-500" : "hl";
      const id = sg.ev !== null && !seenEv.has(sg.ev) ? (seenEv.add(sg.ev), `ev-${sg.ev}`) : undefined;
      return (
        <mark
          key={i}
          id={id}
          className={`${cls} ${sg.f & 1 ? "cursor-pointer" : ""} rounded-sm`}
          style={sg.f & 1 && sg.f & 6 ? { boxShadow: "inset 0 -3px 0 #fbbf24" } : undefined}
          title={sg.f & 1 ? "Click to remove highlight" : sg.ev !== null ? `Evidence for Q${sg.ev}` : undefined}
          onClick={() => {
            if (!(sg.f & 1)) return;
            setHl((h) => ({ ...h, [key]: (h[key] ?? []).filter(([s, e]) => !(sg.start >= s && sg.start < e)) }));
          }}
        >
          {sg.t}
        </mark>
      );
    });
  }

  const resultFor = (n: number) => result?.results.find((r) => r.n === n);
  /** First and last question number of each passage. */
  const span = (idx: number): [number, number] => {
    const qs = allQ.filter((q) => q.pi === idx);
    return [qs[0].n, qs[qs.length - 1].n];
  };
  const [showKey, setShowKey] = useState(false);
  const isTest = Boolean(test);

  return (
    <div className="-mx-4 -mt-4 flex flex-col md:h-[calc(100vh-49px)]">
      {/* top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="min-w-0">
          <div className="truncate font-semibold">{test ? test.title : passage.title}</div>
          <div className="text-xs text-slate-500">
            {isTest ? (
              <span className="tag-approx mr-1">Full practice test · 3 passages · 60 min</span>
            ) : (
              <>
                <span className="tag-drill mr-1">Single passage</span>
                {passage.questionSets.map((s) => READING_TYPE_LABELS[s.type as ReadingType] ?? s.type).join(" · ")}
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {!result && (
            <button className="btn-secondary hidden sm:inline-flex" onMouseDown={(e) => e.preventDefault()} onClick={addHighlightFromSelection} title="Select text in the passage, then click">
              🖍 Highlight
            </button>
          )}
          {!result && <TimerDisplay left={timer.left} total={minutes * 60} />}
          {!result ? (
            <button className="btn-primary" disabled={busy} onClick={submit}>Submit</button>
          ) : mockId ? (
            <Link className="btn-primary" href={`/mock/${mockId}`}>Continue mock →</Link>
          ) : (
            <Link className="btn-secondary" href="/reading">Back to Reading</Link>
          )}
        </div>
      </div>
      <ErrorBox error={err} />

      {result && (
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <Band value={result.band} />
          <div className="text-sm">
            <div className="text-lg font-bold">{result.correct}/{result.total} correct · {Math.round(result.pct)}%</div>
            <div className="text-slate-600">
              {isTest ? "Band from the official conversion table" : "Scaled band"} ≈ {formatBand(result.band)} <span className="tag-approx">approx.</span>
            </div>
          </div>
          <div className="text-xs text-slate-500">Green underline shows where each answer is in the passage. Tag each wrong answer with a reason; it feeds your progress page.</div>
          <button className="btn-secondary ml-auto" onClick={() => setShowKey((v) => !v)}>{showKey ? "Hide answer key" : "📋 Answer key"}</button>
        </div>
      )}
      {result && showKey && <AnswerKey passages={passages.map((_, idx) => span(idx))} result={result} />}

      {/* passage tabs (full test) */}
      {passages.length > 1 && (
        <div className="flex gap-1 border-b border-slate-200 bg-white px-3 pt-2">
          {passages.map((p, idx) => {
            const qs = allQ.filter((q) => q.pi === idx);
            const done = qs.filter((q) => answered(q.n, q.base)).length;
            return (
              <button key={p.id} onClick={() => setPi(idx)} className={`rounded-t-lg border border-b-0 px-3 py-1.5 text-sm ${pi === idx ? "border-slate-200 bg-slate-50 font-semibold text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                Passage {idx + 1} <span className="text-xs text-slate-400">Q{qRange(span(idx)[0], span(idx)[1]).replace(" and ", "–")} · {done}/{qs.length}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* mobile tabs */}
      <div className="flex border-b border-slate-200 bg-white md:hidden">
        {(["passage", "questions"] as const).map((t) => (
          <button key={t} className={`flex-1 py-2 text-sm font-medium capitalize ${tab === t ? "border-b-2 border-indigo-600 text-indigo-700" : "text-slate-500"}`} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 md:grid-cols-2">
        <div className={`overflow-y-auto border-r border-slate-200 bg-white px-5 py-4 ${tab === "passage" ? "" : "hidden md:block"}`} onMouseUp={() => !result && addHighlightFromSelection()}>
          <div className="mb-1 text-lg font-bold tracking-wide">READING PASSAGE {pi + 1}</div>
          <p className="mb-5 text-[15px] text-slate-700">
            <Rich text={passageIntro(pi + 1, ...span(pi))} />
          </p>
          <h2 className="mb-4 text-center font-serif text-2xl font-bold">{passage.title}</h2>
          {passage.paragraphs.map((p) => (
            <div key={p.label} className="mb-4 flex gap-3 font-serif text-[16.5px]">
              <span className="mt-0.5 w-4 shrink-0 font-sans font-bold text-slate-900">{p.label}</span>
              <p data-para={`${pi}:${p.label}`} className="select-text leading-7">
                {renderPara(`${pi}:${p.label}`, p.text)}
              </p>
            </div>
          ))}
          {!result && <button className="btn-secondary mb-6 sm:hidden" onClick={addHighlightFromSelection}>🖍 Highlight selection</button>}
        </div>
        <div ref={qPane} className={`overflow-y-auto bg-white px-5 py-4 ${tab === "questions" ? "" : "hidden md:block"}`}>
          {passage.questionSets.map((s) => (
            <QuestionSetView
              key={s.id}
              set={s}
              paragraphs={passage.paragraphs.map((p) => p.label)}
              cambridge={{ passageNo: pi + 1, paraLabels: passage.paragraphs.map((p) => p.label), computer }}
              answers={answers}
              setAns={setAns}
              flags={flags}
              toggleFlag={(n) => setFlags((f) => { const x = new Set(f); if (x.has(n)) x.delete(n); else x.add(n); return x; })}
              current={current}
              setCurrent={setCurrent}
              disabled={!!result}
              resultFor={resultFor}
              reasons={reasons}
              attemptId={result?.attemptId}
              showEvidence={setFocusEvidence}
            />
          ))}
          {passages.length > 1 && pi < passages.length - 1 && (
            <button className="btn-secondary w-full" onClick={() => { setPi(pi + 1); qPane.current?.scrollTo({ top: 0 }); }}>
              Next: Reading Passage {pi + 2} →
            </button>
          )}
        </div>
      </div>

      {/* navigator */}
      <div className="sticky bottom-14 z-10 flex gap-1 overflow-x-auto border-t border-slate-200 bg-white px-3 py-2 md:bottom-0">
        {allQ.map(({ n, base, pi: qpi }, k) => {
          const r = resultFor(base);
          const ok = r ? (r.maxMarks > 1 ? n - base < r.marks : r.marks > 0) : null;
          const newPart = k > 0 && allQ[k - 1].pi !== qpi;
          return (
            <button
              key={n}
              onClick={() => {
                setPi(qpi);
                setCurrent(base);
                setTab("questions");
                setTimeout(() => document.getElementById(`q-${base}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
              }}
              className={`relative h-8 min-w-8 rounded border text-xs font-semibold ${newPart ? "ml-3" : ""} ${
                ok === true ? "border-emerald-500 bg-emerald-500 text-white" : ok === false ? "border-red-500 bg-red-500 text-white" : answered(n, base) ? "border-slate-700 bg-slate-700 text-white" : "border-slate-300 bg-white"
              } ${current === base ? "ring-2 ring-indigo-500" : ""}`}
            >
              {n}
              {flags.has(base) && <span className="absolute -right-1 -top-1 text-[10px]">🚩</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Cambridge-style answer key: every question 1–40 with the correct answer and a tick or cross. */
function AnswerKey({ passages, result }: { passages: [number, number][]; result: Result }) {
  // "Choose TWO" pairs are one line, as the books print them: 12–13  IN EITHER ORDER  A, C
  const rows = result.results.map((r) => ({
    n: r.n,
    label: r.maxMarks > 1 ? qRange(r.n, r.n + r.maxMarks - 1).replace(" and ", "–") : String(r.n),
    correct: r.maxMarks > 1 ? `${r.correct} (either order)` : r.correct,
    given: r.given,
    ok: r.marks === r.maxMarks,
    part: r.maxMarks > 1 && r.marks > 0 ? `${r.marks}/${r.maxMarks}` : "",
  }));
  return (
    <div className="border-b border-slate-200 bg-white px-4 py-4">
      <div className="mb-3 text-center text-lg font-bold">Answer key</div>
      <div className="grid gap-4 md:grid-cols-3">
        {passages.map(([a, b], idx) => (
          <div key={idx}>
            <div className="mb-1 font-bold">Reading Passage {idx + 1}, Questions {qRange(a, b)}</div>
            <table className="w-full text-sm">
              <tbody>
                {rows.filter((r) => r.n >= a && r.n <= b).map((r) => (
                  <tr key={r.n} className="border-b border-slate-100">
                    <td className="w-12 whitespace-nowrap py-0.5 font-bold">{r.label}</td>
                    <td className="py-0.5 font-semibold">{r.correct}</td>
                    <td className={`py-0.5 ${r.ok ? "text-emerald-700" : "text-red-600"}`}>{r.ok ? "✓" : `${r.part ? `🟡 ${r.part}` : "✗"} ${r.given || "—"}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        Answers separated by / are all accepted. For “choose TWO” questions the letters can be in either order. Score: {result.correct}/{result.total}.
      </p>
    </div>
  );
}
