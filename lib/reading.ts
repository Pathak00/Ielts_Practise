import "server-only";
import { findPassage, getReadingTests } from "./content";
import { markSets, sanitizeSets, shiftSet, setMarks, type ClientSet, type QResult, type AnySet } from "./qsets";
import type { Passage } from "./content-schemas";

export type { ClientSet, QResult, ClientQuestion } from "./qsets";
export type ClientPassage = Omit<Passage, "questionSets"> & { questionSets: ClientSet[] };

/** Passage as sent to the browser: no answers, no evidence. */
export function sanitizePassage(p: Passage, types?: string[]): ClientPassage {
  return { ...p, questionSets: sanitizeSets(p.questionSets.filter((s) => !types || types.includes(s.type))) };
}

export function markReading(passageId: string, setIds: string[], answers: Record<string, string | string[]>) {
  const p = findPassage(passageId);
  if (!p) throw new Error("Passage not found");
  return { passage: p, results: markSets(p.questionSets.filter((x) => setIds.includes(x.id)) as AnySet[], answers) };
}

/** A full test's passages with questions renumbered 1–40 across the three passages. */
export function fullReadingTest(testId: string) {
  const t = getReadingTests().find((x) => x.id === testId);
  if (!t) return null;
  let off = 0;
  const passages: Passage[] = [];
  for (const id of t.passages) {
    const p = findPassage(id);
    if (!p) return null;
    const sets = p.questionSets.map((s) => shiftSet(s as AnySet, off));
    off += p.questionSets.reduce((a, s) => a + setMarks(s as AnySet), 0);
    passages.push({ ...p, questionSets: sets as Passage["questionSets"] });
  }
  return { test: t, passages, total: off };
}

export function markReadingTest(testId: string, answers: Record<string, string | string[]>): { title: string; results: QResult[] } {
  const ft = fullReadingTest(testId);
  if (!ft) throw new Error("Test not found");
  return { title: ft.test.title, results: markSets(ft.passages.flatMap((p) => p.questionSets) as AnySet[], answers) };
}
