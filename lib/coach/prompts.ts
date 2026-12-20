// Optional deeper questions from the marking engine (Claude, or the local model). Pure (no fs).
import { z } from "zod";

export const CoachReply = z.object({
  working: z.string(),
  questions: z.array(z.object({ focus: z.string(), question: z.string(), clue: z.string() })),
  directions: z.array(z.object({ text: z.string(), note: z.string() })),
  challenge: z.string(),
});
export type CoachReply = z.infer<typeof CoachReply>;

export interface CoachAsk {
  task: 1 | 2;
  promptText: string;
  visualDescription?: string;
  job: string;
  sentence: string;
  previous: string[];
  plan: string[];
  level: number;
}

const RULES = `You coach one IELTS Academic Writing candidate who wants to learn to write without help. His written English is around Band 5 to 5.5 and his target is 7.5.
Your only tool is the question. Never do the thinking for him.

Hard rules:
- NEVER write a corrected, improved or sample version of his sentence, or any part of it longer than three words.
- NEVER give a complete sentence he could use in his answer, even as an example about another topic.
- Do not give the right word or form when he could find it. Ask the question that leads him there.
- If a figure or a trend is wrong, do not tell him the right one. Ask where on the visual he read it.
- Use short, simple English. Be warm but honest. No empty praise.`;

export function coachSystemPrompt(): string {
  return `${RULES}

Reply with these fields:
- "working": one specific thing that already works in his sentence, and why (one short sentence).
- "questions": 1 to 3 items, most important first. "focus" is the exact words from HIS sentence the question is about (or "" for the whole sentence). "question" makes him notice a weakness in the idea, logic, precision, grammar or naturalness. "clue" names the rule or the thinking step, still without the answer.
- "directions": 2 to 4 different ways he could rebuild it. "text" is at most 5 words: a grammatical structure, a type of word, or an angle. "note" says when it is the better choice, so that he has to choose.
- "challenge": one demanding question about his idea, that a sceptical reader would ask.`;
}

export function coachUserPrompt(a: CoachAsk): string {
  return `IELTS Writing Task ${a.task}.
=== QUESTION ===
${a.promptText}
${a.visualDescription ? `\n=== DATA IN THE VISUAL (for your checking only; never reveal a figure) ===\n${a.visualDescription}\n` : ""}${a.plan.filter(Boolean).length ? `\n=== HIS PLAN ===\n${a.plan.filter(Boolean).map((p) => `- ${p}`).join("\n")}\n` : ""}${a.previous.length ? `\n=== HIS ANSWER SO FAR ===\n${a.previous.join(" ")}\n` : ""}
=== THE JOB OF THIS SENTENCE ===
${a.job}

=== HIS SENTENCE ===
${a.sentence}
=== END ===
${a.level >= 3 ? "He is at a high level of independence: ask fewer, harder questions and keep the clues indirect." : "He still needs support: make the first question easy to act on."}`;
}

/** For claude.ai, when no engine is available in the app: a live conversation that follows the same rules. */
export function coachCopyPrompt(a: CoachAsk): string {
  return `${RULES}

How to run this conversation:
1. Ask me ONE question at a time about my sentence, then wait for my answer or my new version.
2. If I am stuck, give a clue. If I am still stuck, give 2 or 3 directions to choose from (a structure, a type of word, an angle), never the wording.
3. Ask me why my new version is better before you move on.
4. If I ask you to "just correct it", refuse kindly and ask a smaller question.
5. When the sentence is strong, say so in one line and ask me for the next one.

${coachUserPrompt(a)}

Start with your first question.`;
}

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const GIVEAWAY = /\b(you (could|can|should|might) (write|say|use|change|replace|rewrite|rephrase)|(corrected|improved|better) (version|sentence)|should be ["“'‘]|rewrite it as|for example, ["“'‘]|try writing|instead of .{1,40}, (use|write|say)|change .{1,40} to )/i;

/** True if the text quotes a phrase of 4+ words that the student did not write himself. */
export function leaks(text: string, sentence: string): boolean {
  if (GIVEAWAY.test(text)) return true;
  const own = norm(sentence);
  for (const m of text.matchAll(/["“]([^"”]+)["”]/g)) if (words(m[1]) >= 4 && !own.includes(norm(m[1]))) return true;
  return false;
}

/** Models slip. Anything that looks like an answer is removed before the student sees it. */
export function cleanCoachReply(r: CoachReply, sentence: string): { reply: CoachReply; removed: number } {
  let removed = 0;
  const keep = (...xs: string[]) => {
    const bad = xs.some((x) => leaks(x, sentence));
    if (bad) removed++;
    return !bad;
  };
  const questions = r.questions
    .filter((q) => q.question.trim() && keep(q.question))
    .map((q) => ({ ...q, focus: norm(sentence).includes(norm(q.focus)) ? q.focus : "", clue: keep(q.clue) ? q.clue : "" }))
    .slice(0, 3);
  const directions = r.directions.filter((x) => {
    if (words(x.text) > 7) {
      removed++;
      return false;
    }
    return x.text.trim() && keep(x.text, x.note);
  }).slice(0, 4);
  return { reply: { working: keep(r.working) ? r.working : "", questions, directions, challenge: keep(r.challenge) ? r.challenge : "" }, removed };
}
