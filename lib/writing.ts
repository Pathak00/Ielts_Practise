import "server-only";
import { getAttempt, updateAttempt, addMistakes, addVocabUpgrades } from "./data";
import { getTask1, getTask2 } from "./content";
import { describeVisual } from "./visual-text";
import { taskBand, writingBand, roundHalf } from "./scoring";
import { cleanRewrite, type WritingMark, type FullRewrite } from "./marking-schemas";
import type { WritingTaskInfo } from "./prompts";

export interface WritingTaskEntry {
  task: 1 | 2;
  contentId: string;
  answer: string;
  /** Questions typed in from a Cambridge book (contentId CAM…): kept here because the app has no copy. */
  promptText?: string;
  /** Task 1 from a book: the user's notes on the chart, so the marker can check the figures. */
  visualDescription?: string;
  transcribed?: boolean;
  legibilityNotes?: string;
  photos?: string[];
  mark?: WritingMark;
  taskBand?: number;
  /** "api" (Claude API), "paste" (claude.ai reply) or "ollama:<model>" (local). */
  markedBy?: string;
  /** The whole answer rewritten at Band 8. Kept apart from `mark` so scores and feedback are never affected. */
  fullRewrite?: FullRewriteEntry;
}

export interface FullRewriteEntry extends FullRewrite {
  /** The answer text it was written from, to tell when the answer has since been edited. */
  basedOn: string;
  /** Same tags as markedBy. */
  by: string;
  createdAt: string;
}

export interface WritingDetails {
  mode: "hand" | "typed";
  tasks: WritingTaskEntry[];
  writingBand?: number;
  [k: string]: unknown;
}

export function taskInfo(t: { task: 1 | 2; contentId: string; promptText?: string; visualDescription?: string }): WritingTaskInfo {
  const { task, contentId } = t;
  if (t.promptText) {
    const vis = t.visualDescription?.trim();
    return {
      task,
      promptText: t.promptText,
      wantModelAnswer: true, // book tasks: the app has no model answer
      visualDescription:
        task === 1
          ? vis
            ? `Key facts from the visual, as noted by the student (from a Cambridge IELTS book): ${vis}`
            : "The visual is printed in a Cambridge IELTS book and is not available. Judge the overview, organisation and comparisons, and do not penalise figures you cannot check."
          : undefined,
    };
  }
  if (task === 1) {
    const t1 = getTask1().find((x) => x.id === contentId);
    if (!t1) throw new Error(`Task 1 ${contentId} not found`);
    return { task, promptText: `${t1.title}

${t1.prompt}`, visualDescription: describeVisual(t1.data), wantModelAnswer: true }; // Task 1 content has only a short overview
  }
  const t2 = getTask2().find((x) => x.id === contentId);
  if (!t2) throw new Error(`Task 2 ${contentId} not found`);
  return { task, promptText: t2.prompt, wantModelAnswer: !t2.modelAnswer };
}

export async function getWritingAttempt(id: number) {
  const a = await getAttempt(id);
  if (!a || a.section !== "writing") throw new Error("Writing attempt not found");
  return { attempt: a, details: a.details as unknown as WritingDetails };
}

/** Store a full Band 8 rewrite for one task. Touches nothing else in the attempt. */
export async function saveFullRewrite(id: number, idx: number, r: FullRewrite, by: string) {
  const { details } = await getWritingAttempt(id);
  const t = details.tasks[idx];
  if (!t) throw new Error("Task index out of range");
  t.fullRewrite = { rewrite: cleanRewrite(r.rewrite), changes: r.changes.filter((c) => c.trim()).slice(0, 8), basedOn: t.answer, by, createdAt: new Date().toISOString() };
  const model = r.modelAnswer ? cleanRewrite(r.modelAnswer) : "";
  if (model) t.fullRewrite.modelAnswer = model;
  await updateAttempt(id, { details: details as unknown as Record<string, unknown> });
  return t.fullRewrite;
}

/** Store a mark for one task and recompute the Writing band; side effects: mistakes + vocab deck. */
export async function applyWritingMark(id: number, idx: number, mark: WritingMark, by: string) {
  const { attempt, details } = await getWritingAttempt(id);
  const t = details.tasks[idx];
  if (!t) throw new Error("Task index out of range");
  const clamp = (b: number) => Math.max(0, Math.min(9, b));
  for (const k of ["ta", "cc", "lr", "gra"] as const) mark.criteria[k].band = clamp(mark.criteria[k].band);
  const firstMark = !t.mark;
  t.mark = mark;
  t.markedBy = by;
  t.taskBand = taskBand({ ta: mark.criteria.ta.band, cc: mark.criteria.cc.band, lr: mark.criteria.lr.band, gra: mark.criteria.gra.band });
  const t1 = details.tasks.find((x) => x.task === 1 && x.taskBand !== undefined);
  const t2 = details.tasks.find((x) => x.task === 2 && x.taskBand !== undefined);
  let band: number | null = null;
  let approx = false;
  if (t1 && t2) band = writingBand(t1.taskBand!, t2.taskBand!);
  else if (t2 || t1) {
    band = roundHalf((t2 ?? t1)!.taskBand!);
    approx = true; // single-task estimate
  }
  details.writingBand = band ?? undefined;
  await updateAttempt(id, { details: details as unknown as Record<string, unknown>, band, approx, estimate: true });

  if (!firstMark) return details; // re-mark: don't duplicate mistakes / vocab
  await addMistakes(
    "writing",
    mark.errors.slice(0, 5).map((e) => ({
      qType: `T${t.task} ${e.type}`,
      myAnswer: e.original,
      correctAnswer: e.correction,
      reason: e.type,
      note: e.explanation,
    })),
    `${attempt.title ?? "Writing"} (T${t.task})`,
    id,
  );
  await addVocabUpgrades(mark.vocabUpgrades.slice(0, 3), "upgrade");
  return details;
}
