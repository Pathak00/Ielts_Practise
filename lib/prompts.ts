// Prompt builders shared by the API route and the "Copy marking prompt" fallback. Pure (no fs).

export interface WritingTaskInfo {
  task: 1 | 2;
  promptText: string;
  /** Task 1: a textual description of the visual's data so the marker can check accuracy. */
  visualDescription?: string;
}

export const WRITING_JSON_SHAPE = `{
  "criteria": {
    "ta":  {"band": <0-9 whole number>, "reason": "<1-2 sentences>"},
    "cc":  {"band": ..., "reason": "..."},
    "lr":  {"band": ..., "reason": "..."},
    "gra": {"band": ..., "reason": "..."}
  },
  "errors": [ {"original": "...", "correction": "...", "type": "grammar|word choice|cohesion|spelling|punctuation", "explanation": "..."} ],  // top 5, most band-limiting first
  "wordCount": <number>,
  "legibility": "<handwriting legibility notes, or 'typed' if typed>",
  "weakestParagraph": {"original": "<the paragraph as written>", "rewrite": "<the same paragraph rewritten at Band 8, same ideas>", "why": "<what changed>"},
  "vocabUpgrades": [ {"word": "...", "meaning": "...", "collocations": ["..."], "example": "<IELTS-style sentence>", "replaces": "<the weaker word I used>"} ],  // exactly 3
  "overallComment": "<2-3 sentences: the single most important thing to fix to gain +0.5>"
}`;

export function writingSystemPrompt(rubric: string): string {
  return `You are a strict, experienced IELTS Academic Writing examiner. Mark against the band descriptors below (May 2023 version, summarised).
Be calibrated, not generous: candidates are preparing for a real test and inflated scores hurt them. Award whole bands per criterion.
Apply the usual caps (e.g. Task 1 with no clear overview rarely exceeds TA 5; under-length responses lose marks in TA/TR).
The scores you give are ESTIMATES and will be labelled as such.

${rubric}`;
}

export function writingUserPrompt(info: WritingTaskInfo, answer: string, handwritten: boolean): string {
  const label = info.task === 1 ? "Task 1 (Academic report, ≥150 words, ~20 min)" : "Task 2 (essay, ≥250 words, ~40 min)";
  return `Mark this IELTS Academic Writing ${label}.
${handwritten ? "The answer was handwritten on paper and transcribed; ignore transcription formatting, but do count genuine spelling errors." : "The answer was typed."}
For Task 1 the "ta" criterion means Task Achievement; for Task 2 it means Task Response.

=== TASK PROMPT ===
${info.promptText}
${info.visualDescription ? `\n=== DATA IN THE VISUAL (for checking accuracy) ===\n${info.visualDescription}\n` : ""}
=== CANDIDATE ANSWER ===
${answer}
=== END ===`;
}

/** Full prompt to paste into claude.ai when there is no API key. */
export function writingCopyPrompt(rubric: string, info: WritingTaskInfo, answer: string, handwritten: boolean): string {
  return `${writingSystemPrompt(rubric)}

${writingUserPrompt(info, answer || "[I will attach photos of my handwritten answer. First transcribe them exactly — keep my errors — then mark.]", handwritten)}

Give me: band per criterion with a short reason, the task band (mean of the 4), the top 5 errors with corrections, word count and legibility notes, a Band 8 rewrite of my weakest paragraph, and 3 vocabulary upgrades.
Finish with ONE fenced \`\`\`json block in exactly this shape (I paste it back into my tracker app):
${WRITING_JSON_SHAPE}`;
}

export function transcriptionPrompt(): string {
  return `These are photos of a handwritten IELTS Writing answer (pages in order).
Transcribe the handwriting EXACTLY as written: keep the candidate's spelling, grammar and punctuation mistakes, keep paragraph breaks (blank line between paragraphs), do not correct anything.
Ignore crossed-out text. If a word is illegible, give your best guess wrapped like [?word?] and list it in uncertainWords.
In legibilityNotes, comment briefly on how easy the handwriting is to read for an examiner (letter formation, spacing, crossings-out).`;
}

export interface SpeakingInfo {
  parts: { part: 1 | 2 | 3; questions: string[]; transcript: string; durationSec: number }[];
  stats: { wpm: number; fillers: number; repeated: { word: string; count: number }[] };
}

export const SPEAKING_JSON_SHAPE = `{
  "criteria": {
    "fc":   {"band": <0-9>, "reason": "..."},
    "lr":   {"band": ..., "reason": "..."},
    "gra":  {"band": ..., "reason": "..."},
    "pron": {"band": ..., "reason": "rough guess only — not reliably assessable from a transcript"}
  },
  "grammarErrors": [ {"original": "...", "correction": "..."} ],
  "betterPhrases": [ {"original": "...", "better": "..."} ],
  "vocabUpgrades": [ {"word": "...", "meaning": "...", "collocations": ["..."], "example": "...", "replaces": "..."} ],  // exactly 3
  "pronunciationNote": "...",
  "overallComment": "..."
}`;

export function speakingSystemPrompt(rubric: string): string {
  return `You are a strict, experienced IELTS Speaking examiner marking from an automatic speech-recognition transcript plus timing data.
Recognition errors are possible: do not penalise obvious mis-recognitions of correct words. Pronunciation can only be judged very roughly from text — say so and keep the pron score conservative and clearly caveated.
Award whole bands per criterion. Scores are ESTIMATES.

${rubric}`;
}

export function speakingUserPrompt(info: SpeakingInfo): string {
  const body = info.parts
    .map(
      (p) =>
        `--- Part ${p.part} (${Math.round(p.durationSec)}s) ---\nQuestions:\n${p.questions.map((q) => `- ${q}`).join("\n")}\nTranscript:\n${p.transcript || "[no speech recorded]"}`,
    )
    .join("\n\n");
  return `Mark this IELTS Speaking practice.
Measured stats: ${info.stats.wpm} words per minute; ${info.stats.fillers} fillers/hesitation markers (um, uh, er, like, you know...); most repeated content words: ${info.stats.repeated.map((r) => `${r.word}×${r.count}`).join(", ") || "none"}.

${body}

Give band per criterion with reasons, grammar errors with corrections, up to 6 better phrases (more natural/precise Band 7–8 alternatives for things I actually said), and 3 vocabulary upgrades.`;
}

export function speakingCopyPrompt(rubric: string, info: SpeakingInfo): string {
  return `${speakingSystemPrompt(rubric)}

${speakingUserPrompt(info)}

Finish with ONE fenced \`\`\`json block in exactly this shape (I paste it back into my tracker app):
${SPEAKING_JSON_SHAPE}`;
}

/* ---------- local speaking stats ---------- */

const FILLERS = ["um", "uh", "er", "erm", "ah", "hmm", "like", "you know", "i mean", "sort of", "kind of", "basically", "actually"];
const STOP = new Set(
  "the a an and or but so to of in on at for with is are was were be been it this that i you he she they we my your our their me him her them do does did have has had not no yes very really just can will would could should there here what which who when where how because if as from by about also more most some any all one".split(
    " ",
  ),
);

export function speakingStats(transcript: string, durationSec: number) {
  const lower = transcript.toLowerCase();
  const words = lower.match(/[a-z']+/g) ?? [];
  let fillers = 0;
  for (const f of FILLERS) {
    const re = new RegExp(`\\b${f.replace(" ", "\\s+")}\\b`, "g");
    fillers += (lower.match(re) ?? []).length;
  }
  const counts = new Map<string, number>();
  for (const w of words) if (!STOP.has(w) && w.length > 2) counts.set(w, (counts.get(w) ?? 0) + 1);
  const repeated = [...counts.entries()]
    .filter(([, c]) => c >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));
  const wpm = durationSec > 0 ? Math.round((words.length / durationSec) * 60) : 0;
  return { words: words.length, wpm, fillers, repeated };
}

export function countWords(text: string): number {
  return (text.trim().match(/\S+/g) ?? []).length;
}
