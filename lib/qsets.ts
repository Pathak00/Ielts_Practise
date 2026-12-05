// Question sets shared by Reading and Listening: send-to-browser (no answers), renumber, mark. Pure.
import { isCorrect, scoreMulti } from "./answers";

type Opt = { key: string; text: string };

export interface AnyQuestion {
  n: number;
  prompt: string;
  options?: Opt[];
  answer: string[];
  evidence: string;
  explanation?: string;
}

export interface AnySet {
  id: string;
  type: string;
  instructions: string;
  wordLimit?: string;
  options?: Opt[];
  summary?: { title?: string; text: string };
  diagram?: { title: string; nodes: { x: number; y: number; label: string }[]; edges: [number, number][] };
  table?: { title?: string; columns: string[]; rows: string[][] };
  flow?: { title?: string; steps: string[] };
  map?: {
    title: string;
    items: { label: string; x: number; y: number; w: number; h: number; kind: string }[];
    spots: { key: string; x: number; y: number }[];
    here?: { x: number; y: number; label: string };
  };
  questions: AnyQuestion[];
}

/** As sent to the browser: no answers, no evidence. */
export type ClientQuestion = { n: number; prompt: string; options?: Opt[]; selectCount?: number };
export type ClientSet = Omit<AnySet, "questions"> & { questions: ClientQuestion[] };

export function sanitizeSets(sets: AnySet[]): ClientSet[] {
  return sets.map((s) => ({
    ...s,
    questions: s.questions.map((q) => ({
      n: q.n,
      prompt: q.prompt,
      options: q.options,
      selectCount: s.type === "mcq_multi" ? q.answer.length : undefined,
    })),
  }));
}

const shiftGaps = (t: string, off: number) => t.replace(/\{(\d+)\}/g, (_, n) => `{${Number(n) + off}}`);

/** Renumber a set (Q1 → Q1+off), including the {n} gaps in its text, table, flow-chart and diagram. */
export function shiftSet<S extends AnySet>(s: S, off: number): S {
  if (!off) return s;
  return {
    ...s,
    summary: s.summary && { ...s.summary, text: shiftGaps(s.summary.text, off) },
    diagram: s.diagram && { ...s.diagram, nodes: s.diagram.nodes.map((nd) => ({ ...nd, label: shiftGaps(nd.label, off) })) },
    table: s.table && { ...s.table, rows: s.table.rows.map((r) => r.map((c) => shiftGaps(c, off))) },
    flow: s.flow && { ...s.flow, steps: s.flow.steps.map((x) => shiftGaps(x, off)) },
    questions: s.questions.map((q) => ({ ...q, n: q.n + off })),
  };
}

/** Marks one question set counts for (mcq_multi: one per letter). */
export const setMarks = (s: AnySet) => s.questions.reduce((a, q) => a + (s.type === "mcq_multi" ? q.answer.length : 1), 0);

export interface QResult {
  n: number;
  marks: number;
  maxMarks: number;
  type: string;
  given: string;
  correct: string;
  evidence: string;
  explanation?: string;
}

export function markSets(sets: AnySet[], answers: Record<string, string | string[]>): QResult[] {
  const results: QResult[] = [];
  for (const s of sets) {
    for (const q of s.questions) {
      const a = answers[String(q.n)];
      if (s.type === "mcq_multi") {
        const chosen = Array.isArray(a) ? a : a ? [a] : [];
        results.push({ n: q.n, marks: scoreMulti(chosen, q.answer), maxMarks: q.answer.length, type: s.type, given: chosen.join(", "), correct: q.answer.join(", "), evidence: q.evidence, explanation: q.explanation });
      } else {
        const given = Array.isArray(a) ? a.join(" ") : (a ?? "");
        results.push({ n: q.n, marks: isCorrect(given, q.answer) ? 1 : 0, maxMarks: 1, type: s.type, given, correct: q.answer.join(" / "), evidence: q.evidence, explanation: q.explanation });
      }
    }
  }
  return results;
}

/** One tracker row per mark (mcq_multi counts each letter). */
export function resultRows(results: QResult[]) {
  return results.flatMap((r) =>
    Array.from({ length: r.maxMarks }, (_, i) => ({ qType: r.type, qNum: r.n + i, correct: i < r.marks, myAnswer: r.given, correctAnswer: r.correct })),
  );
}
