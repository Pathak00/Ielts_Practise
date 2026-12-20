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

/** The candidate's whole answer rewritten at Band 8 (same task, ideas and data). Stored beside the mark, not inside it. */
export const FullRewrite = z.object({
  rewrite: z.string(),
  changes: z.array(z.string()),
  /** A complete Band 8 answer of the model's own, for tasks the app has no model answer for. */
  modelAnswer: z.string().optional(),
});
export type FullRewrite = z.infer<typeof FullRewrite>;
/** Same, with the model answer required (sent to the AI when the task has no stored model answer). */
export const FullRewriteWithModel = FullRewrite.extend({ modelAnswer: z.string() });

/** A pasted claude.ai reply: the usual mark, optionally with the full rewrite. */
export const WritingMarkPaste = WritingMark.extend({ fullRewrite: FullRewrite.optional() });

/** Drop a "Changes:" list that a model sometimes appends to the essay text itself. */
export function cleanRewrite(text: string): string {
  // Only a line that is nothing but the heading, so a paragraph like "Changes in travel time..." is kept.
  return text.split(/\n[ \t]*(?:\*\*|#+[ \t]*)?(?:changes|what changed|key changes)[ \t]*(?:\*\*)?[ \t]*:?[ \t]*(?:\*\*)?[ \t]*\n/i)[0].trim();
}

/** Read a pasted full-rewrite reply: the JSON block if there is one, otherwise the plain text. */
export function parseRewriteReply(text: string): FullRewrite {
  let json: unknown;
  try {
    json = extractJson(text);
  } catch {
    json = undefined;
  }
  const obj = json && typeof json === "object" && "fullRewrite" in json ? (json as { fullRewrite: unknown }).fullRewrite : json;
  const r = FullRewrite.safeParse(obj);
  if (r.success && r.data.rewrite.trim())
    return { rewrite: r.data.rewrite.trim(), changes: r.data.changes, ...(r.data.modelAnswer?.trim() ? { modelAnswer: r.data.modelAnswer.trim() } : {}) };
  const plain = text.replace(/```[a-z]*\s*|```/g, "").trim();
  if (!plain || plain.startsWith("{")) throw new Error("Couldn't find the rewritten answer in the pasted reply.");
  return { rewrite: plain, changes: [] };
}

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
