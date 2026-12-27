import "server-only";
import { getTask1, getTask2, getWritingSamples } from "./content";
import { T1_TYPE_LABELS, T2_TYPE_LABELS, type Task1, type Task2, type WritingSample } from "./content-schemas";

export type ResolvedSample =
  | { sample: WritingSample; task: 1; question: Task1; text: string; words: number; typeLabel: string; title: string }
  | { sample: WritingSample; task: 2; question: Task2; text: string; words: number; typeLabel: string; title: string };

export const countWords = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

/** Each high-band sample joined to its question in the Task 1 / Task 2 bank (Task 1 first, in file order). */
export function resolvedSamples(): ResolvedSample[] {
  const t1 = getTask1();
  const t2 = getTask2();
  const out: ResolvedSample[] = [];
  for (const sample of getWritingSamples()) {
    if (sample.task === 1) {
      const question = t1.find((t) => t.id === sample.ref);
      if (!question || !sample.answer) continue;
      out.push({ sample, task: 1, question, text: sample.answer, words: countWords(sample.answer), typeLabel: T1_TYPE_LABELS[question.type], title: question.title });
    } else {
      const question = t2.find((t) => t.id === sample.ref);
      if (!question) continue;
      const text = sample.answer ?? question.modelAnswer;
      out.push({ sample, task: 2, question, text, words: countWords(text), typeLabel: T2_TYPE_LABELS[question.type], title: question.prompt });
    }
  }
  return out.sort((a, b) => a.task - b.task);
}

/** Official criterion names; the first differs between the two tasks. */
export function criterionNames(task: 1 | 2): Record<"ta" | "cc" | "lr" | "gra", string> {
  return {
    ta: task === 1 ? "Task Achievement" : "Task Response",
    cc: "Coherence and Cohesion",
    lr: "Lexical Resource",
    gra: "Grammatical Range and Accuracy",
  };
}
