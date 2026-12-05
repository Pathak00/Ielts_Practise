import { z } from "zod";

const Crit = z.object({ band: z.number(), reason: z.string() });

export const WritingMark = z.object({
  criteria: z.object({ ta: Crit, cc: Crit, lr: Crit, gra: Crit }),
  errors: z.array(
    z.object({ original: z.string(), correction: z.string(), type: z.string(), explanation: z.string() }),
  ),
  wordCount: z.number(),
  legibility: z.string(),
  weakestParagraph: z.object({ original: z.string(), rewrite: z.string(), why: z.string() }),
  vocabUpgrades: z.array(
    z.object({
      word: z.string(),
      meaning: z.string(),
      collocations: z.array(z.string()),
      example: z.string(),
      replaces: z.string(),
    }),
  ),
  overallComment: z.string(),
});
export type WritingMark = z.infer<typeof WritingMark>;

export const Transcription = z.object({
  transcription: z.string(),
  legibilityNotes: z.string(),
  uncertainWords: z.array(z.string()),
});
export type Transcription = z.infer<typeof Transcription>;

export const SpeakingMark = z.object({
  criteria: z.object({ fc: Crit, lr: Crit, gra: Crit, pron: Crit }),
  grammarErrors: z.array(z.object({ original: z.string(), correction: z.string() })),
  betterPhrases: z.array(z.object({ original: z.string(), better: z.string() })),
  vocabUpgrades: z.array(
    z.object({ word: z.string(), meaning: z.string(), collocations: z.array(z.string()), example: z.string(), replaces: z.string() }),
  ),
  pronunciationNote: z.string(),
  overallComment: z.string(),
});
export type SpeakingMark = z.infer<typeof SpeakingMark>;

/** Pull the last ```json block (or a bare JSON object) out of a pasted claude.ai reply. */
export function extractJson(text: string): unknown {
  const blocks = [...text.matchAll(/```(?:json)?\s*([\s\S]*?)```/g)].map((m) => m[1]);
  const candidates = blocks.length ? blocks.reverse() : [text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)];
  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch {
      /* try next */
    }
  }
  throw new Error("No valid JSON block found in the pasted reply.");
}
