import "server-only";
import { getAttempt, updateAttempt, addMistakes, addVocabUpgrades } from "./data";
import { speakingBand } from "./scoring";
import type { SpeakingMark } from "./marking-schemas";
import type { SpeakingInfo } from "./prompts";

export interface SpeakingPartEntry {
  part: 1 | 2 | 3;
  title: string;
  questions: string[];
  transcript: string;
  durationSec: number;
  audio?: string;
}

export interface SpeakingDetails {
  parts: SpeakingPartEntry[];
  stats: SpeakingInfo["stats"] & { words: number };
  mark?: SpeakingMark;
  /** "api" (Claude API), "paste" (claude.ai reply) or "ollama:<model>" (local). */
  markedBy?: string;
  [k: string]: unknown;
}

export async function getSpeakingAttempt(id: number) {
  const a = await getAttempt(id);
  if (!a || a.section !== "speaking") throw new Error("Speaking attempt not found");
  return { attempt: a, details: a.details as unknown as SpeakingDetails };
}

export function speakingInfo(d: SpeakingDetails): SpeakingInfo {
  return { parts: d.parts.map((p) => ({ part: p.part, questions: p.questions, transcript: p.transcript, durationSec: p.durationSec })), stats: d.stats };
}

export async function applySpeakingMark(id: number, mark: SpeakingMark, by: string) {
  const { attempt, details } = await getSpeakingAttempt(id);
  const clamp = (b: number) => Math.max(0, Math.min(9, b));
  for (const k of ["fc", "lr", "gra", "pron"] as const) mark.criteria[k].band = clamp(mark.criteria[k].band);
  const first = !details.mark;
  details.mark = mark;
  details.markedBy = by;
  const band = speakingBand({ fc: mark.criteria.fc.band, lr: mark.criteria.lr.band, gra: mark.criteria.gra.band, pron: mark.criteria.pron.band });
  await updateAttempt(id, { details: details as unknown as Record<string, unknown>, band, estimate: true });
  if (first) {
    await addMistakes(
      "speaking",
      mark.grammarErrors.slice(0, 8).map((e) => ({ qType: "grammar", myAnswer: e.original, correctAnswer: e.correction, reason: "grammar" })),
      attempt.title ?? "Speaking",
      id,
    );
    await addVocabUpgrades(mark.vocabUpgrades.slice(0, 3), "upgrade");
  }
  return band;
}
