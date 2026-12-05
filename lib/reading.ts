import "server-only";
import { findPassage } from "./content";
import { isCorrect, scoreMulti } from "./answers";
import type { Passage, QuestionSet } from "./content-schemas";

/** Passage as sent to the browser: no answers, no evidence. */
export type ClientQuestion = { n: number; prompt: string; options?: { key: string; text: string }[]; selectCount?: number };
export type ClientSet = Omit<QuestionSet, "questions"> & { questions: ClientQuestion[] };
export type ClientPassage = Omit<Passage, "questionSets"> & { questionSets: ClientSet[] };

export function sanitizePassage(p: Passage, types?: string[]): ClientPassage {
  return {
    ...p,
    questionSets: p.questionSets
      .filter((s) => !types || types.includes(s.type))
      .map((s) => ({
        ...s,
        questions: s.questions.map((q) => ({
          n: q.n,
          prompt: q.prompt,
          options: q.options,
          selectCount: s.type === "mcq_multi" ? q.answer.length : undefined,
        })),
      })),
  };
}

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

export function markReading(passageId: string, setIds: string[], answers: Record<string, string | string[]>) {
  const p = findPassage(passageId);
  if (!p) throw new Error("Passage not found");
  const results: QResult[] = [];
  for (const s of p.questionSets.filter((x) => setIds.includes(x.id))) {
    for (const q of s.questions) {
      const a = answers[String(q.n)];
      if (s.type === "mcq_multi") {
        const chosen = Array.isArray(a) ? a : a ? [a] : [];
        results.push({
          n: q.n,
          marks: scoreMulti(chosen, q.answer),
          maxMarks: q.answer.length,
          type: s.type,
          given: chosen.join(", "),
          correct: q.answer.join(", "),
          evidence: q.evidence,
          explanation: q.explanation,
        });
      } else {
        const given = Array.isArray(a) ? a.join(" ") : a ?? "";
        results.push({
          n: q.n,
          marks: isCorrect(given, q.answer) ? 1 : 0,
          maxMarks: 1,
          type: s.type,
          given,
          correct: q.answer.join(" / "),
          evidence: q.evidence,
          explanation: q.explanation,
        });
      }
    }
  }
  return { passage: p, results };
}
