"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ClientPassage, ClientSet, QResult } from "@/lib/reading";
import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { useCountdown, TimerDisplay, postJson, ErrorBox, Band } from "@/components/ui";
import { formatBand } from "@/lib/scoring";

type Answers = Record<string, string | string[]>;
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

export default function ReadingTest({ passage, minutes, reasons, mockId, onDone }: { passage: ClientPassage; minutes: number; reasons: string[]; mockId?: number; onDone?: (r: Result) => void }) {
  const [answers, setAnswers] = useState<Answers>({});
  const [flags, setFlags] = useState<Set<number>>(new Set());
  const [hl, setHl] = useState<Record<string, Range[]>>({});
  const [current, setCurrent] = useState<number>(passage.questionSets[0].questions[0].n);
  const [tab, setTab] = useState<"passage" | "questions">("passage");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [started] = useState(() => Date.now());
  const [focusEvidence, setFocusEvidence] = useState<number | null>(null);
  const passageRef = useRef<HTMLDivElement>(null);
  const submittedRef = useRef(false);

  const allQ = useMemo(
    () =>
      passage.questionSets.flatMap((s) =>
        s.questions.flatMap((q) => (q.selectCount ? Array.from({ length: q.selectCount }, (_, i) => ({ n: q.n + i, base: q.n })) : [{ n: q.n, base: q.n }])),
      ),
    [passage],
  );

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setBusy(true);
    try {
      const r = await postJson<Result>("/api/reading/submit", {
        passageId: passage.id,
        setIds: passage.questionSets.map((s) => s.id),
        answers,
        durationSec: (Date.now() - started) / 1000,
        mockId,
      });
      setResult(r);
      onDone?.(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      submittedRef.current = false;
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }, [answers, passage, started, mockId, onDone]);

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
    const label = para.dataset.para!;
    setHl((h) => ({ ...h, [label]: [...(h[label] ?? []), [s, e]] }));
    sel.removeAllRanges();
  }, []);

  const evidenceFor = useMemo(() => {
    const m: Record<string, { s: number; e: number; n: number; ok: boolean }[]> = {};
    if (!result) return m;
    for (const r of result.results) {
      for (const p of passage.paragraphs) {
        const i = findCI(p.text, r.evidence);
        if (i >= 0) {
          (m[p.label] ??= []).push({ s: i, e: i + r.evidence.length, n: r.n, ok: r.marks === r.maxMarks });
          break;
        }
      }
    }
    return m;
  }, [result, passage]);

  useEffect(() => {
    if (focusEvidence === null) return;
    const el = document.getElementById(`ev-${focusEvidence}`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTab("passage");
  }, [focusEvidence]);

  function renderPara(label: string, text: string) {
    const flagsArr = new Array(text.length).fill(0) as number[];
    const marks: (number | null)[] = new Array(text.length).fill(null);
    for (const [s, e] of hl[label] ?? []) for (let i = s; i < e && i < text.length; i++) flagsArr[i] |= 1;
    for (const ev of evidenceFor[label] ?? [])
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
            setHl((h) => ({ ...h, [label]: (h[label] ?? []).filter(([s, e]) => !(sg.start >= s && sg.start < e)) }));
          }}
        >
          {sg.t}
        </mark>
      );
    });
  }

  const resultFor = (n: number) => result?.results.find((r) => r.n === n);

  return (
    <div className="-mx-4 -mt-4 flex flex-col md:h-[calc(100vh-49px)]">
      {/* top bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="min-w-0">
          <div className="truncate font-semibold">{passage.title}</div>
          <div className="text-xs text-slate-500">
            <span className="tag-drill mr-1">Drill — not score-predictive</span>
            {passage.questionSets.map((s) => READING_TYPE_LABELS[s.type]).join(" · ")}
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
          ) : (
            mockId ? <Link className="btn-primary" href={`/mock/${mockId}`}>Continue mock →</Link> : <Link className="btn-secondary" href="/reading">Back to Reading</Link>
          )}
        </div>
      </div>
      <ErrorBox error={err} />

      {result && (
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <Band value={result.band} />
          <div className="text-sm">
            <div className="text-lg font-bold">{result.correct}/{result.total} correct · {Math.round(result.pct)}%</div>
            <div className="text-slate-600">Scaled band ≈ {formatBand(result.band)} <span className="tag-approx">approx.</span> <span className="tag-drill">Drill — not score-predictive</span></div>
          </div>
          <div className="text-xs text-slate-500">Green underline = evidence sentence. Tag each wrong answer with a reason below — it feeds your tracker.</div>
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
        <div ref={passageRef} className={`overflow-y-auto border-r border-slate-200 bg-white px-5 py-4 ${tab === "passage" ? "" : "hidden md:block"}`} onMouseUp={() => !result && addHighlightFromSelection()}>
          <h2 className="mb-3 text-xl font-bold">{passage.title}</h2>
          {passage.paragraphs.map((p) => (
            <div key={p.label} className="mb-4 flex gap-3">
              <span className="mt-0.5 font-bold text-slate-400">{p.label}</span>
              <p data-para={p.label} className="select-text leading-7">
                {renderPara(p.label, p.text)}
              </p>
            </div>
          ))}
          {!result && <button className="btn-secondary mb-6 sm:hidden" onClick={addHighlightFromSelection}>🖍 Highlight selection</button>}
        </div>
        <div className={`overflow-y-auto bg-slate-50 px-4 py-4 ${tab === "questions" ? "" : "hidden md:block"}`}>
          {passage.questionSets.map((s) => (
            <QuestionSetView
              key={s.id}
              set={s}
              paragraphs={passage.paragraphs.map((p) => p.label)}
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
        </div>
      </div>

      {/* navigator */}
      <div className="sticky bottom-14 z-10 flex gap-1 overflow-x-auto border-t border-slate-200 bg-white px-3 py-2 md:bottom-0">
        {allQ.map(({ n, base }) => {
          const r = resultFor(base);
          const ok = r ? (r.maxMarks > 1 ? n - base < r.marks : r.marks > 0) : null;
          return (
            <button
              key={n}
              onClick={() => {
                setCurrent(base);
                setTab("questions");
                document.getElementById(`q-${base}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
              }}
              className={`relative h-8 min-w-8 rounded border text-xs font-semibold ${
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

function QuestionSetView(props: {
  set: ClientSet;
  paragraphs: string[];
  answers: Answers;
  setAns: (n: number, v: string | string[]) => void;
  flags: Set<number>;
  toggleFlag: (n: number) => void;
  current: number;
  setCurrent: (n: number) => void;
  disabled: boolean;
  resultFor: (n: number) => QResult | undefined;
  reasons: string[];
  attemptId?: number;
  showEvidence: (n: number) => void;
}) {
  const { set, answers, setAns, disabled } = props;
  const first = set.questions[0].n;
  const lastQ = set.questions[set.questions.length - 1];
  const last = lastQ.n + (lastQ.selectCount ?? 1) - 1;
  const letterOptions = set.type === "matching_information" ? props.paragraphs.map((l) => ({ key: l, text: `Paragraph ${l}` })) : set.options;

  const textInput = (n: number, cls = "w-40") => (
    <input
      className={`input inline-block py-1 ${cls}`}
      value={(answers[n] as string) ?? ""}
      disabled={disabled}
      onFocus={() => props.setCurrent(n)}
      onChange={(e) => setAns(n, e.target.value)}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
    />
  );

  return (
    <section className="mb-6">
      <h3 className="font-bold">Questions {first}{last !== first ? `–${last}` : ""}</h3>
      <p className="mb-1 text-sm text-slate-700">{set.instructions}</p>
      {set.wordLimit && <p className="mb-2 text-sm font-semibold">Write {set.wordLimit} for each answer.</p>}

      {set.options && ["matching_headings", "matching_features", "matching_sentence_endings"].includes(set.type) && (
        <div className="mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm">
          <div className="label">{set.type === "matching_headings" ? "List of headings" : set.type === "matching_features" ? "List of people / features" : "Endings"}</div>
          <ul className="space-y-0.5">
            {set.options.map((o) => (
              <li key={o.key}><b className="inline-block w-8">{o.key}</b>{o.text}</li>
            ))}
          </ul>
        </div>
      )}

      {set.type === "diagram_label" && set.diagram && <Diagram d={set.diagram} />}

      {set.type === "summary_completion" && set.summary ? (
        <div className="rounded-lg border border-slate-200 bg-white p-3 leading-9">
          {set.summary.title && <div className="mb-1 text-center font-semibold">{set.summary.title}</div>}
          {set.options && set.options.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2 rounded bg-slate-50 p-2 text-sm">
              {set.options.map((o) => <span key={o.key}><b>{o.key}</b> {o.text}</span>)}
            </div>
          )}
          {set.summary.text.split(/(\{\d+\})/).map((part, i) => {
            const m = part.match(/^\{(\d+)\}$/);
            if (!m) return <span key={i}>{part}</span>;
            const n = Number(m[1]);
            return (
              <span key={i} id={`q-${n}`} className="whitespace-nowrap">
                <b className="mx-1 text-xs">({n})</b>
                {set.options?.length ? (
                  <select className="input inline-block w-auto py-1" value={(answers[n] as string) ?? ""} disabled={disabled} onChange={(e) => setAns(n, e.target.value)}>
                    <option value=""></option>
                    {set.options.map((o) => <option key={o.key} value={o.key}>{o.key}</option>)}
                  </select>
                ) : (
                  textInput(n, "w-36")
                )}
                <FlagBtn {...props} n={n} />
              </span>
            );
          })}
          <div className="mt-3 space-y-2">{set.questions.map((q) => <Feedback key={q.n} n={q.n} {...props} />)}</div>
        </div>
      ) : (
        <ol className="space-y-3">
          {set.questions.map((q) => (
            <li key={q.n} id={`q-${q.n}`} className={`rounded-lg border bg-white p-3 ${props.current === q.n ? "border-indigo-400" : "border-slate-200"}`} onClick={() => props.setCurrent(q.n)}>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="text-sm"><b className="mr-2">{q.selectCount ? `${q.n}–${q.n + q.selectCount - 1}` : q.n}</b>{set.type === "sentence_completion" ? q.prompt.split("________").map((part, i, arr) => <span key={i}>{part}{i < arr.length - 1 && textInput(q.n)}</span>) : q.prompt}</div>
                <FlagBtn {...props} n={q.n} />
              </div>
              {(set.type === "tfng" || set.type === "ynng") && (
                <div className="flex flex-wrap gap-3 text-sm">
                  {(set.type === "tfng" ? ["TRUE", "FALSE", "NOT GIVEN"] : ["YES", "NO", "NOT GIVEN"]).map((v) => (
                    <label key={v} className="flex items-center gap-1.5">
                      <input type="radio" name={`q${q.n}`} checked={answers[q.n] === v} disabled={disabled} onChange={() => setAns(q.n, v)} />
                      {v}
                    </label>
                  ))}
                </div>
              )}
              {set.type === "mcq_single" && (
                <div className="space-y-1 text-sm">
                  {q.options?.map((o) => (
                    <label key={o.key} className="flex items-start gap-2">
                      <input type="radio" className="mt-1" name={`q${q.n}`} checked={answers[q.n] === o.key} disabled={disabled} onChange={() => setAns(q.n, o.key)} />
                      <span><b>{o.key}</b> {o.text}</span>
                    </label>
                  ))}
                </div>
              )}
              {set.type === "mcq_multi" && (
                <div className="space-y-1 text-sm">
                  <div className="text-xs text-slate-500">Choose {q.selectCount === 2 ? "TWO" : q.selectCount === 3 ? "THREE" : q.selectCount} letters.</div>
                  {q.options?.map((o) => {
                    const cur = (answers[q.n] as string[]) ?? [];
                    const checked = cur.includes(o.key);
                    return (
                      <label key={o.key} className="flex items-start gap-2">
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={checked}
                          disabled={disabled || (!checked && cur.length >= (q.selectCount ?? 2))}
                          onChange={() => setAns(q.n, checked ? cur.filter((x) => x !== o.key) : [...cur, o.key])}
                        />
                        <span><b>{o.key}</b> {o.text}</span>
                      </label>
                    );
                  })}
                </div>
              )}
              {["matching_headings", "matching_features", "matching_sentence_endings", "matching_information"].includes(set.type) && (
                <select className="input w-auto py-1" value={(answers[q.n] as string) ?? ""} disabled={disabled} onChange={(e) => setAns(q.n, e.target.value)}>
                  <option value="">—</option>
                  {letterOptions?.map((o) => <option key={o.key} value={o.key}>{o.key}{set.type === "matching_information" ? "" : ` — ${o.text.slice(0, 50)}`}</option>)}
                </select>
              )}
              {(["short_answer", "diagram_label"].includes(set.type) || (set.type === "sentence_completion" && !q.prompt.includes("________"))) && textInput(q.n, "w-full sm:w-64")}
              <Feedback n={q.n} {...props} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function FlagBtn({ n, flags, toggleFlag, disabled }: { n: number; flags: Set<number>; toggleFlag: (n: number) => void; disabled: boolean }) {
  if (disabled) return null;
  return (
    <button type="button" title="Flag for review" className={`ml-1 rounded px-1 text-xs ${flags.has(n) ? "bg-amber-200" : "text-slate-400 hover:bg-slate-100"}`} onClick={(e) => { e.stopPropagation(); toggleFlag(n); }}>
      🚩
    </button>
  );
}

function Feedback({ n, resultFor, reasons, attemptId, showEvidence }: { n: number; resultFor: (n: number) => QResult | undefined; reasons: string[]; attemptId?: number; showEvidence: (n: number) => void }) {
  const r = resultFor(n);
  const [reason, setReason] = useState("");
  if (!r) return null;
  const ok = r.marks === r.maxMarks;
  return (
    <div className={`mt-2 rounded-md p-2 text-sm ${ok ? "bg-emerald-50" : "bg-red-50"}`}>
      <div>
        {ok ? "✅" : r.marks > 0 ? "🟡" : "❌"} Your answer: <b>{r.given || "—"}</b>
        {!ok && <> · Correct: <b className="text-emerald-700">{r.correct}</b></>}
        {r.maxMarks > 1 && <> · {r.marks}/{r.maxMarks} marks</>}
      </div>
      <button className="mt-1 text-left text-xs text-slate-700 hover:underline" onClick={() => showEvidence(n)}>
        📍 Evidence: “{r.evidence}”
      </button>
      {r.explanation && <div className="mt-1 text-xs text-slate-600">💡 {r.explanation}</div>}
      {!ok && attemptId && (
        <select
          className="input mt-1 w-auto py-1 text-xs"
          value={reason}
          onChange={async (e) => {
            setReason(e.target.value);
            for (let i = 0; i < r.maxMarks; i++) await postJson("/api/mistakes/reason", { attemptId, qNum: n + i, reason: e.target.value }).catch(() => {});
          }}
        >
          <option value="">Why did I get it wrong?</option>
          {reasons.map((x) => <option key={x}>{x}</option>)}
        </select>
      )}
    </div>
  );
}

function Diagram({ d }: { d: NonNullable<ClientSet["diagram"]> }) {
  const W = 600;
  const H = 260;
  const bw = 150;
  const bh = 56;
  const px = (x: number) => 10 + (x / 100) * (W - bw - 20);
  const py = (y: number) => 10 + (y / 100) * (H - bh - 20);
  return (
    <div className="mb-3 rounded-lg border border-slate-200 bg-white p-2">
      <div className="mb-1 text-center text-sm font-semibold">{d.title}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        <defs>
          <marker id="darr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#475569" />
          </marker>
        </defs>
        {d.edges.map(([a, b], i) => {
          const A = d.nodes[a];
          const B = d.nodes[b];
          const ax = px(A.x) + bw / 2, ay = py(A.y) + bh / 2, bx = px(B.x) + bw / 2, by = py(B.y) + bh / 2;
          const dx = bx - ax, dy = by - ay;
          const sx = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) * (bw / 2 + 2) : 0;
          const sy = Math.abs(dx) > Math.abs(dy) ? 0 : Math.sign(dy) * (bh / 2 + 2);
          return <line key={i} x1={ax + sx} y1={ay + sy} x2={bx - sx * 1.05} y2={by - sy * 1.1} stroke="#475569" strokeWidth={2} markerEnd="url(#darr)" />;
        })}
        {d.nodes.map((nd, i) => (
          <g key={i}>
            <rect x={px(nd.x)} y={py(nd.y)} width={bw} height={bh} rx={8} fill={nd.label.includes("{") ? "#fef9c3" : "#eff6ff"} stroke="#64748b" />
            <foreignObject x={px(nd.x) + 4} y={py(nd.y) + 4} width={bw - 8} height={bh - 8}>
              <div style={{ fontSize: 11, lineHeight: 1.25, textAlign: "center" }}>{nd.label.replace(/\{(\d+)\}/g, "($1) ________")}</div>
            </foreignObject>
          </g>
        ))}
      </svg>
    </div>
  );
}
