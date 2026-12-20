// Prompt builders shared by the API route and the "Copy marking prompt" fallback. Pure (no fs).

export interface WritingTaskInfo {
  task: 1 | 2;
  promptText: string;
  /** Task 1: a textual description of the visual's data so the marker can check accuracy. */
  visualDescription?: string;
  /** The app has no full model answer for this task (all Task 1s, Cambridge book tasks): ask for a complete one. */
  wantModelAnswer?: boolean;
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

/**
 * How to judge Task 1 figures. The marker gets exact data, but the candidate only sees the picture and
 * must estimate values read off an axis, as in the real test. Without this rule markers dock TA for
 * reasonable estimates.
 */
export const FIGURE_ACCURACY_RULES = `How to judge the figures (Task 1):
- You may have the exact data; the candidate only had the visual. Where the data says values are not printed on the visual, the candidate had to estimate them by eye, exactly as in the real test.
- Accept any reading within about half a gridline step of the true value (roughly ±5% of the axis range), especially with approximation language ("about", "around", "just under", "roughly a third"). Treat such figures as ACCURATE: never lower Task Achievement, never list them as errors, and never "correct" them to the exact number.
- Rounding a printed value is also fine (46.3% → "about 46%" or "nearly half").
- Only count a figure as inaccurate when it is clearly misread: well outside that range, the wrong series or category, the wrong unit or scale, or when it reverses a trend, ranking or comparison. Judge accuracy by whether the trends and comparisons are right, not by matching decimals.
- Sensible approximation language is a strength (Band 7+ uses it naturally), not a weakness.`;

export function writingUserPrompt(info: WritingTaskInfo, answer: string, handwritten: boolean): string {
  const label = info.task === 1 ? "Task 1 (Academic report, ≥150 words, ~20 min)" : "Task 2 (essay, ≥250 words, ~40 min)";
  return `Mark this IELTS Academic Writing ${label}.
${handwritten ? "The answer was handwritten on paper and transcribed; ignore transcription formatting, but do count genuine spelling errors." : "The answer was typed."}
For Task 1 the "ta" criterion means Task Achievement; for Task 2 it means Task Response.
${info.task === 1 ? `\n${FIGURE_ACCURACY_RULES}\n` : ""}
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

Give me: band per criterion with a short reason, the task band (mean of the 4), the top 5 errors with corrections, word count and legibility notes, a Band 8 rewrite of my weakest paragraph, 3 vocabulary upgrades, and finally my WHOLE answer rewritten as a Band 8 model answer${info.wantModelAnswer ? ", plus a complete Band 8 model answer of your own to the same task" : ""}.
${rewriteRules(info.task)}
${info.wantModelAnswer ? modelAnswerRules(info.task) + "\n" : ""}Finish with ONE fenced \`\`\`json block in exactly this shape (I paste it back into my tracker app):
${writingJsonShapeWithRewrite(!!info.wantModelAnswer)}`;
}

/* ---------- full Band 8 rewrite of the whole answer ---------- */

export const REWRITE_JSON_SHAPE = `{
  "rewrite": "<my WHOLE answer rewritten at Band 8: every paragraph, separated by a blank line>",
  "changes": ["<one short point: what you changed and which criterion it helps>", "..."]  // 4-6 points
}`;

const MODEL_ANSWER_LINE = `  "modelAnswer": "<YOUR OWN complete Band 8 answer to the task, first word to last: every paragraph, separated by a blank line>"`;

/** The rewrite JSON, optionally with a complete model answer written from scratch. */
export function rewriteJsonShape(withModel: boolean): string {
  return withModel ? REWRITE_JSON_SHAPE.replace(/\n\}$/, `,\n${MODEL_ANSWER_LINE}\n}`) : REWRITE_JSON_SHAPE;
}

/** The marking JSON with the full rewrite added (copy-prompt flow only; the API marks and rewrites in two calls). */
export function writingJsonShapeWithRewrite(withModel: boolean): string {
  return WRITING_JSON_SHAPE.replace(
    /\n\}$/,
    `,
  "fullRewrite": ${rewriteJsonShape(withModel).replace(/\n/g, "\n  ")}
}`,
  );
}
export const WRITING_JSON_SHAPE_WITH_REWRITE = writingJsonShapeWithRewrite(false);

/** A complete model answer of the model's own, for tasks where the app only has an overview or nothing. */
export function modelAnswerRules(task: 1 | 2): string {
  const shape =
    task === 1
      ? `170–200 words: an introduction that paraphrases the task, a clear overview of the main trends/features, then 2 body paragraphs that group the data logically with accurate figures and comparisons. No opinions or causes. Take every figure from the data above (where values are not printed on the visual, round them as a candidate reading the chart would, with "about", "just over" and so on); if the data is not given, use the figures from my answer and do not invent new ones.`
      : `270–320 words: an introduction with a clear position, 2–3 body paragraphs each with one central idea developed with explanation and a specific example, and a conclusion.`;
  return `Also write "modelAnswer": YOUR OWN complete Band 8 answer to the same task, written from the first word to the last, exactly as a top candidate would hand it in. Not an outline, not notes and not only an overview: the whole response. ${shape} It does not need to use my ideas. British spelling; separate paragraphs with a blank line.`;
}

function rewriteRules(task: 1 | 2): string {
  const shape =
    task === 1
      ? `- Task 1: 170–200 words. Introduction that paraphrases the task, a clear overview of the main trends/features, then 2 body paragraphs grouping the data logically with accurate figures and comparisons. Keep the figures I reported when they are reasonable estimates (see the figure rules: a value read off an axis within about half a gridline step counts as correct, and keeps my approximation wording); correct only figures that are clearly misread; add key figures I missed. Where values are not printed on the visual, write them as a candidate would read them (rounded, with "about", "just over" and so on), not as exact decimals. No opinions or causes.`
      : `- Task 2: 270–320 words, 4–5 paragraphs. Keep my position and answer every part of the question; a clear thesis in the introduction, one central idea per body paragraph developed with explanation and a specific example, and a conclusion that restates my position.`;
  return `Rules for the full rewrite:
- Rewrite the ENTIRE response, not just a paragraph. Keep my task, my position, my main ideas, examples and data, and my paragraph plan where it works; fix what does not (missing overview, unclear position, thin or off-topic ideas, missing conclusion).
${shape}
- Band 8, not Band 9 showing-off: precise, natural vocabulary and collocations; a mix of simple and complex sentences that are almost all error-free; smooth paragraph transitions and referencing without mechanical linkers or memorised phrases.
- British spelling. Separate paragraphs with a blank line.
- If my answer is very short or off-topic, write a full Band 8 answer to the task, reusing whatever of mine is relevant, and say so in "changes".`;
}

export function rewriteSystemPrompt(rubric: string): string {
  return `You are an experienced IELTS Academic Writing examiner and teacher. You write full model answers that show a candidate how THEIR OWN response would look at Band 8, so they can compare it paragraph by paragraph.
The band descriptors (May 2023 version, summarised) are below; your rewrite must meet Band 8 on all four criteria.

${rubric}`;
}

export function rewriteUserPrompt(info: WritingTaskInfo, answer: string): string {
  const label = info.task === 1 ? "Task 1 (Academic report)" : "Task 2 (essay)";
  return `Rewrite this IELTS Academic Writing ${label} as a complete Band 8 model answer.

${rewriteRules(info.task)}

In "changes", give 4–6 short points explaining the most useful differences between my version and yours (organisation, transitions, vocabulary, grammar, task coverage).
${info.task === 1 ? `\n${FIGURE_ACCURACY_RULES}\n` : ""}${info.wantModelAnswer ? `\n${modelAnswerRules(info.task)}\n` : ""}
=== TASK PROMPT ===
${info.promptText}
${info.visualDescription ? `\n=== DATA IN THE VISUAL ===\n${info.visualDescription}\n` : ""}
=== CANDIDATE ANSWER ===
${answer}
=== END ===`;
}

/** Full-rewrite prompt to paste into claude.ai (no API key, or an attempt marked before this feature existed). */
export function rewriteCopyPrompt(rubric: string, info: WritingTaskInfo, answer: string): string {
  return `${rewriteSystemPrompt(rubric)}

${rewriteUserPrompt(info, answer)}

Finish with ONE fenced \`\`\`json block in exactly this shape (I paste it back into my tracker app):
${rewriteJsonShape(!!info.wantModelAnswer)}`;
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
