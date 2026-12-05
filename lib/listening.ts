import "server-only";
import { findListeningTest } from "./content";
import { markSets, sanitizeSets, type AnySet, type ClientSet } from "./qsets";
import type { ListeningPart } from "./content-schemas";

/** The script goes to the browser because the browser's voices read it aloud; the page hides it until you submit. */
export type ClientPart = Omit<ListeningPart, "questionSets"> & { questionSets: ClientSet[] };
export interface ClientListening {
  id: string;
  title: string;
  kind: "real" | "tts";
  parts: ClientPart[];
}

export function clientListening(testId: string, parts?: number[]): ClientListening | null {
  const t = findListeningTest(testId);
  if (!t) return null;
  const ps = t.parts.filter((p) => !parts?.length || parts.includes(p.n));
  if (!ps.length) return null;
  return { id: t.id, title: t.title, kind: t.kind ?? "tts", parts: ps.map((p) => ({ ...p, questionSets: sanitizeSets(p.questionSets as AnySet[]) })) };
}

export function markListening(testId: string, parts: number[], answers: Record<string, string | string[]>) {
  const t = findListeningTest(testId);
  if (!t) throw new Error("Listening test not found");
  const sets = t.parts.filter((p) => parts.includes(p.n)).flatMap((p) => p.questionSets) as AnySet[];
  return { test: t, results: markSets(sets, answers) };
}
