"use client";
// Renders question sets for Reading and Listening (every official question type), with feedback after marking.
import { useState } from "react";
import type { ClientSet, QResult } from "@/lib/qsets";
import { cambridgeInstructions, groupHeading, listTitle, type CamCtx, type InstrLine } from "@/lib/cambridge";
import { postJson } from "@/components/ui";

export type Answers = Record<string, string | string[]>;

export interface SetViewProps {
  set: ClientSet;
  /** Paragraph letters, for Reading "matching information". */
  paragraphs?: string[];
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
  evidenceLabel?: string;
  /** Reading: word headings and instructions as in the Cambridge IELTS books. */
  cambridge?: CamCtx;
}

/** Text with **bold** spans. */
export function Rich({ text }: { text: string }) {
  return <>{text.split(/(\*\*[^*]+\*\*)/).map((t, i) => (t.startsWith("**") ? <b key={i}>{t.slice(2, -2)}</b> : <span key={i}>{t}</span>))}</>;
}

function InstructionLines({ lines }: { lines: InstrLine[] }) {
  return (
    <div className="mb-3 space-y-1 text-[15px] leading-6 text-slate-800">
      {lines.map((l, i) =>
        "rows" in l ? (
          <table key={i} className="my-1">
            <tbody>
              {l.rows.map(([k, v]) => (
                <tr key={k}>
                  <td className="whitespace-nowrap pr-6 align-top font-bold">{k}</td>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p key={i} className={i === 0 ? "italic" : ""}>
            <Rich text={l.text} />
          </p>
        ),
      )}
    </div>
  );
}

const MATCH_TYPES = ["matching_headings", "matching_features", "matching_sentence_endings", "matching_information", "matching"];
const GAP_TYPES = ["summary_completion", "form_completion", "note_completion"];

export function lastNumber(set: ClientSet) {
  const q = set.questions[set.questions.length - 1];
  return q.n + (q.selectCount ?? 1) - 1;
}

export function QuestionSetView(props: SetViewProps) {
  const { set, answers, setAns, disabled, cambridge } = props;
  // Cambridge prints each "Choose TWO letters" question as its own group (Questions 12 and 13).
  if (cambridge && set.type === "mcq_multi" && set.questions.length > 1)
    return <>{set.questions.map((q) => <QuestionSetView key={q.n} {...props} set={{ ...set, questions: [q] }} />)}</>;
  const first = set.questions[0].n;
  const last = lastNumber(set);
  const letterOptions =
    set.type === "matching_information"
      ? (props.paragraphs ?? []).map((l) => ({ key: l, text: `Paragraph ${l}` }))
      : set.type === "map_plan_labelling" && !set.options?.length
        ? (set.map?.spots ?? []).map((s) => ({ key: s.key, text: "" }))
        : set.options;

  const gap = (n: number, cls = "w-36") => (
    <span key={`g${n}`} id={`q-${n}`} className="inline-flex items-center whitespace-nowrap">
      <b className="mx-1 text-xs text-slate-500">{n}</b>
      {set.options?.length && GAP_TYPES.includes(set.type) ? (
        <select className="input inline-block w-auto py-1" value={(answers[n] as string) ?? ""} disabled={disabled} onFocus={() => props.setCurrent(n)} onChange={(e) => setAns(n, e.target.value)}>
          <option value=""></option>
          {set.options.map((o) => <option key={o.key} value={o.key}>{o.key}</option>)}
        </select>
      ) : (
        <TextIn n={n} cls={cls} {...props} />
      )}
      <FlagBtn {...props} n={n} />
    </span>
  );

  /** Text with {n} gaps. */
  const withGaps = (text: string, cls?: string) =>
    text.split(/(\{\d+\})/).map((part, i) => {
      const m = part.match(/^\{(\d+)\}$/);
      return m ? gap(Number(m[1]), cls) : <span key={i}>{part}</span>;
    });

  const feedbackAll = <div className="mt-3 space-y-2">{set.questions.map((q) => <Feedback key={q.n} n={q.n} {...props} />)}</div>;

  return (
    <section className="mb-6">
      {cambridge ? (
        <>
          <h3 className="mb-2 text-base font-bold">{groupHeading(first, last)}</h3>
          <InstructionLines lines={cambridgeInstructions(set, first, last, cambridge)} />
        </>
      ) : (
        <>
          <h3 className="font-bold">Questions {first}{last !== first ? `–${last}` : ""}</h3>
          <p className="mb-1 whitespace-pre-line text-sm text-slate-700">{set.instructions}</p>
          {set.wordLimit && <p className="mb-2 text-sm font-semibold">Write {set.wordLimit} for each answer.</p>}
        </>
      )}

      {set.options && set.options.length > 0 && (MATCH_TYPES.includes(set.type) || (set.type === "map_plan_labelling" && set.options.some((o) => o.text))) && (
        <div className={cambridge ? "mx-auto mb-4 max-w-md border border-slate-800 bg-white px-4 py-3 text-[15px]" : "mb-3 rounded-lg border border-slate-200 bg-white p-3 text-sm"}>
          {cambridge ? (
            listTitle(set) && <div className="mb-2 text-center font-bold">{listTitle(set)}</div>
          ) : (
            <div className="label">{set.type === "matching_headings" ? "List of headings" : set.type === "matching_sentence_endings" ? "Endings" : "Options"}</div>
          )}
          <ul className="space-y-0.5">
            {set.options.map((o) => (
              <li key={o.key}><b className="inline-block w-8">{o.key}</b>{o.text}</li>
            ))}
          </ul>
        </div>
      )}

      {set.type === "diagram_label" && set.diagram && <Diagram d={set.diagram} />}
      {set.type === "map_plan_labelling" && set.map && <MapView m={set.map} />}

      {GAP_TYPES.includes(set.type) && set.summary ? (
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          {set.summary.title && <div className="mb-2 text-center font-semibold">{set.summary.title}</div>}
          {set.options && set.options.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 rounded bg-slate-50 p-2 text-sm">
              {set.options.map((o) => <span key={o.key}><b>{o.key}</b> {o.text}</span>)}
            </div>
          )}
          {set.summary.text.includes("\n") ? (
            <div className="space-y-1.5 text-[15px]">
              {set.summary.text.split("\n").map((line, i) => {
                if (!line.trim()) return <div key={i} className="h-2" />;
                if (line.startsWith("# ")) return <div key={i} className="pt-2 font-semibold">{withGaps(line.slice(2))}</div>;
                if (line.startsWith("- ")) return <div key={i} className="flex gap-2 pl-2 leading-9"><span className="text-slate-400">•</span><span>{withGaps(line.slice(2))}</span></div>;
                return <div key={i} className="leading-9">{withGaps(line)}</div>;
              })}
            </div>
          ) : (
            <div className="leading-9">{withGaps(set.summary.text)}</div>
          )}
          {feedbackAll}
        </div>
      ) : set.type === "table_completion" && set.table ? (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          {set.table.title && <div className="mb-2 text-center font-semibold">{set.table.title}</div>}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>{set.table.columns.map((c, i) => <th key={i} className="border border-slate-300 bg-slate-100 p-2 text-left">{c}</th>)}</tr>
              </thead>
              <tbody>
                {set.table.rows.map((r, i) => (
                  <tr key={i}>{r.map((c, j) => <td key={j} className="border border-slate-300 p-2 align-top leading-9">{withGaps(c, "w-28")}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          {feedbackAll}
        </div>
      ) : set.type === "flow_chart" && set.flow ? (
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          {set.flow.title && <div className="mb-2 text-center font-semibold">{set.flow.title}</div>}
          <div className="mx-auto flex max-w-lg flex-col items-stretch">
            {set.flow.steps.map((st, i) => (
              <div key={i} className="flex flex-col items-center">
                <div className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-center text-sm leading-9">{withGaps(st)}</div>
                {i < set.flow!.steps.length - 1 && <div className="py-0.5 text-slate-400">↓</div>}
              </div>
            ))}
          </div>
          {feedbackAll}
        </div>
      ) : (
        <ol className="space-y-3">
          {set.questions.map((q) => (
            <li
              key={q.n}
              id={`q-${q.n}`}
              className={
                cambridge
                  ? `border-l-2 py-1.5 pl-3 ${props.current === q.n ? "border-indigo-500 bg-indigo-50/40" : "border-transparent"}`
                  : `rounded-lg border bg-white p-3 ${props.current === q.n ? "border-indigo-400" : "border-slate-200"}`
              }
              onClick={() => props.setCurrent(q.n)}
            >
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className={cambridge ? "text-[15px] leading-7" : "text-sm leading-8"}>
                  <b className="mr-2">{q.selectCount ? `${q.n}–${q.n + q.selectCount - 1}` : q.n}</b>
                  {cambridge && /^(Label|Gap) \d+$/.test(q.prompt) ? null : q.prompt.includes("________") ? q.prompt.split("________").map((part, i, arr) => <span key={i}>{part}{i < arr.length - 1 && <TextIn n={q.n} cls="w-40" {...props} />}</span>) : q.prompt}
                </div>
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
                  {(q.options ?? set.options)?.map((o) => (
                    <label key={o.key} className="flex items-start gap-2">
                      <input type="radio" className="mt-1" name={`q${q.n}`} checked={answers[q.n] === o.key} disabled={disabled} onChange={() => setAns(q.n, o.key)} />
                      <span><b>{o.key}</b> {o.text}</span>
                    </label>
                  ))}
                </div>
              )}
              {set.type === "mcq_multi" && (
                <div className="space-y-1 text-sm">
                  {!cambridge && <div className="text-xs text-slate-500">Choose {q.selectCount === 2 ? "TWO" : q.selectCount === 3 ? "THREE" : q.selectCount} letters.</div>}
                  {(q.options ?? set.options)?.map((o) => {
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
              {(MATCH_TYPES.includes(set.type) || set.type === "map_plan_labelling") && (
                <select className="input w-auto max-w-full py-1" value={(answers[q.n] as string) ?? ""} disabled={disabled} onChange={(e) => setAns(q.n, e.target.value)}>
                  <option value="">—</option>
                  {letterOptions?.map((o) => (
                    <option key={o.key} value={o.key}>{o.key}{set.type === "matching_information" || !o.text ? "" : ` — ${o.text.slice(0, 50)}`}</option>
                  ))}
                </select>
              )}
              {(["short_answer", "diagram_label"].includes(set.type) || (set.type === "sentence_completion" && !q.prompt.includes("________"))) && <TextIn n={q.n} cls="w-full sm:w-64" {...props} />}
              <Feedback n={q.n} {...props} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function TextIn({ n, cls, answers, setAns, disabled, setCurrent }: { n: number; cls: string } & SetViewProps) {
  return (
    <input
      className={`input inline-block py-1 ${cls}`}
      value={(answers[n] as string) ?? ""}
      disabled={disabled}
      onFocus={() => setCurrent(n)}
      onChange={(e) => setAns(n, e.target.value)}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      aria-label={`Answer ${n}`}
    />
  );
}

export function FlagBtn({ n, flags, toggleFlag, disabled }: { n: number; flags: Set<number>; toggleFlag: (n: number) => void; disabled: boolean }) {
  if (disabled) return null;
  return (
    <button type="button" title="Flag for review" className={`ml-1 rounded px-1 text-xs ${flags.has(n) ? "bg-amber-200" : "text-slate-400 hover:bg-slate-100"}`} onClick={(e) => { e.stopPropagation(); toggleFlag(n); }}>
      🚩
    </button>
  );
}

export function Feedback({ n, resultFor, reasons, attemptId, showEvidence, evidenceLabel = "Evidence" }: { n: number } & Pick<SetViewProps, "resultFor" | "reasons" | "attemptId" | "showEvidence" | "evidenceLabel">) {
  const r = resultFor(n);
  const [reason, setReason] = useState("");
  if (!r) return null;
  const ok = r.marks === r.maxMarks;
  return (
    <div className={`mt-2 rounded-md p-2 text-sm ${ok ? "bg-emerald-50" : "bg-red-50"}`}>
      <div>
        <b className="mr-1">{n}.</b>
        {ok ? "✅" : r.marks > 0 ? "🟡" : "❌"} Your answer: <b>{r.given || "—"}</b>
        {!ok && <> · Correct: <b className="text-emerald-700">{r.correct}</b></>}
        {r.maxMarks > 1 && <> · {r.marks}/{r.maxMarks} marks</>}
      </div>
      <button className="mt-1 text-left text-xs text-slate-700 hover:underline" onClick={() => showEvidence(n)}>
        📍 {evidenceLabel}: “{r.evidence}”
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

export function Diagram({ d }: { d: NonNullable<ClientSet["diagram"]> }) {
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

const FILL: Record<string, string> = {
  building: "#e2e8f0",
  room: "#f1f5f9",
  path: "#fde68a",
  water: "#bae6fd",
  green: "#bbf7d0",
  parking: "#e5e7eb",
  entrance: "#fecaca",
};

/** A plan or map for "map / plan labelling": labelled areas plus lettered spots A, B, C… */
export function MapView({ m }: { m: NonNullable<ClientSet["map"]> }) {
  const W = 600;
  const H = 400;
  const X = (x: number) => (x / 100) * W;
  const Y = (y: number) => (y / 100) * H;
  return (
    <div className="mb-3 rounded-lg border border-slate-200 bg-white p-2">
      <div className="mb-1 text-center text-sm font-semibold">{m.title}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={m.title}>
        <rect x={0} y={0} width={W} height={H} fill="#fafaf9" stroke="#94a3b8" />
        {m.items.map((it, i) => (
          <g key={i}>
            <rect x={X(it.x)} y={Y(it.y)} width={X(it.w)} height={Y(it.h)} rx={it.kind === "water" || it.kind === "green" ? 14 : 3} fill={FILL[it.kind] ?? "#f1f5f9"} stroke={it.kind === "path" ? "none" : "#64748b"} />
            {it.label && (
              <foreignObject x={X(it.x) + 2} y={Y(it.y) + 2} width={Math.max(10, X(it.w) - 4)} height={Math.max(10, Y(it.h) - 4)}>
                <div style={{ fontSize: 11, lineHeight: 1.15, textAlign: "center", color: "#334155", display: "flex", alignItems: "center", justifyContent: "center", height: "100%" }}>{it.label}</div>
              </foreignObject>
            )}
          </g>
        ))}
        {m.spots.map((s) => (
          <g key={s.key}>
            <circle cx={X(s.x)} cy={Y(s.y)} r={13} fill="#4f46e5" stroke="white" strokeWidth={2} />
            <text x={X(s.x)} y={Y(s.y) + 4.5} textAnchor="middle" fontSize={13} fontWeight={700} fill="white">{s.key}</text>
          </g>
        ))}
        {m.here && (
          <g>
            <circle cx={X(m.here.x)} cy={Y(m.here.y)} r={7} fill="#dc2626" />
            <text x={X(m.here.x) + 11} y={Y(m.here.y) + 4} fontSize={12} fontWeight={600} fill="#dc2626">{m.here.label}</text>
          </g>
        )}
        <g transform={`translate(${W - 28}, 30)`}>
          <text x={0} y={-10} textAnchor="middle" fontSize={12} fontWeight={700} fill="#334155">N</text>
          <path d="M0,-6 L5,8 L0,4 L-5,8 z" fill="#334155" />
        </g>
      </svg>
    </div>
  );
}
