import { describe, it, expect } from "vitest";
import fs from "fs";
import { checkSentence, splitSentences, type CheckContext, type Role } from "@/lib/coach/rules";
import { chartFacts } from "@/lib/coach/chart";
import { CHOICES, planQuestions, slotsFor } from "@/lib/coach/plan";
import { assemble, emptySentence, emptyState, nextLevel, suggestLevel, summarise, type SentenceState } from "@/lib/coach/session";
import { cleanCoachReply, coachCopyPrompt, coachSystemPrompt, leaks } from "@/lib/coach/prompts";
import type { Task1, Task2 } from "@/lib/content-schemas";

const t1 = JSON.parse(fs.readFileSync("content/writing-task1.json", "utf8")) as Task1[];
const t2 = JSON.parse(fs.readFileSync("content/writing-task2.json", "utf8")) as Task2[];
const lexicon = new Map(fs.readFileSync("lib/coach/words.txt", "utf8").split(/\s+/).map((w) => [w, 2] as [string, number]));
const ids = (s: string, o: Partial<CheckContext> = {}) => checkSentence(s, { task: 1, role: "free", promptText: "", ...o }).map((f) => f.id);

describe("Think mode: finding weaknesses", () => {
  it.each([
    ["People use there own cars.", "there-their"],
    ["The maps illustrates a village.", "agreement"],
    ["The graph show a rise.", "agreement"],
    ["People who tends to drive pay more.", "agreement"],
    ["The time has surge sharply.", "verb-form"],
    ["Rent accounted to 35% of the budget.", "account"],
    ["Coal fell by 13 percentage.", "percentage-unit"],
    ["The town went through a significant changes.", "article"],
    ["The share increased by double.", "double"],
    ["Visits rose in year 2015.", "year-word"],
    ["Whereas, coal fell sharply.", "although"],
    ["The figure is higher then before.", "then-than"],
    ["The city reached it's peak in 2010.", "its"],
    ["The powder is mixed in a big container, this process is called brewing.", "comma-splice"],
  ])("%s → %s", (s, id) => expect(ids(s)).toContain(id));

  it("finds a misspelling but accepts British and American spelling", () => {
    expect(ids("The goverment built a liesure centre.", { lexicon })).toContain("spelling");
    expect(ids("The colour and color of the center and centre were organised and organized.", { lexicon })).not.toContain("spelling");
  });

  it("stays quiet on at least 93% of the sentences in the app's own model answers", () => {
    let n = 0, flagged = 0;
    for (const t of t2) for (const s of splitSentences(t.modelAnswer)) { n++; if (checkSentence(s, { task: 2, role: "free", promptText: t.prompt, lexicon }).length) flagged++; }
    for (const t of t1) for (const s of splitSentences(t.overview)) { n++; if (checkSentence(s, { task: 1, role: "free", promptText: t.prompt, lexicon, chart: chartFacts(t.data, t.title) }).length) flagged++; }
    expect(flagged / n).toBeLessThan(0.07);
  });

  it("questions a figure that is not on the chart, and accepts estimates, gaps and years", () => {
    const chart = chartFacts(t1[0].data, t1[0].title); // Northport 310 … 340 … 245
    const c = (s: string) => ids(s, { chart });
    expect(c("Northport fell to 150 litres in 2020.")).toContain("figure");
    expect(c("Northport fell to about 250 litres in 2020.")).not.toContain("figure");
    expect(c("Northport fell by 65 litres between 1990 and 2020.")).not.toContain("figure");
  });

  it("checks the job of the sentence", () => {
    const r = (s: string, role: Role, task: 1 | 2 = 2) => ids(s, { role, task, promptText: t2[0].prompt, chart: chartFacts(t1[0].data) });
    expect(r("Many cities have new parks in the centre today.", "explain")).toContain("no-reason");
    expect(r("Many students in many countries have this difficult problem.", "example")).toContain("vague-example");
    expect(r("Overall, the figure was 45% in the first year.", "overview", 1)).toContain("overview-figures");
    expect(r("Some people believe that university education should be free for all students, regardless of family income.", "paraphrase")).toContain("copied");
    expect(r("Commuters spend long hours in traffic because offices are far away.", "paraphrase")).toContain("off-topic");
  });
});

describe("Think mode, Questions only: never gives the answer", () => {
  // "Suggestions: On" may offer replacements, but only in `fixes`, which the check route strips for Questions only.
  it("rule text never contains the missing form", () => {
    const cases: [string, RegExp][] = [
      ["People use there own cars.", /\btheir\b/i],
      ["Rent accounted to 35%.", /\baccount(ed)? for\b/i],
      ["The share increased by double.", /\bdoubled\b/i],
      ["The powder was grinded.", /\bground\b/i],
      ["The figure is higher then before.", /\bthan\b/i],
      ["The maps illustrates a village.", /\billustrate\b/i],
      ["The goverment paid.", /\bgovernment\b/i],
    ];
    for (const [s, answer] of cases) for (const f of checkSentence(s, { task: 1, role: "free", promptText: "", lexicon })) expect(JSON.stringify([f.question, f.clue, f.directions])).not.toMatch(answer);
  });

  it("removes answers that an AI lets slip, but may quote the student", () => {
    const mine = "Pollution is a very big problem for the people in city.";
    expect(leaks("Who exactly are “the people in city”?", mine)).toBe(false);
    expect(leaks("Consider “Air pollution harms the health of urban residents”.", mine)).toBe(true);
    expect(leaks("You could write that pollution damages health.", mine)).toBe(true);
    const { reply, removed } = cleanCoachReply(
      { working: "Clear topic.", questions: [{ focus: "very big problem", question: "What kind of problem?", clue: "Name the effect." }, { focus: "", question: "You could say “pollution harms urban residents”.", clue: "" }], directions: [{ text: "cause and effect", note: "to show why" }, { text: "Air pollution seriously harms the health of city residents", note: "" }], challenge: "Who suffers most?" },
      mine,
    );
    expect(reply.questions).toHaveLength(1);
    expect(reply.directions).toHaveLength(1);
    expect(removed).toBe(2);
  });

  it("tells every engine not to write the sentence", () => {
    expect(coachSystemPrompt()).toContain("NEVER write a corrected");
    expect(coachCopyPrompt({ task: 2, promptText: "Q", job: "J", sentence: "S", previous: [], plan: [], level: 1 })).toContain("ONE question at a time");
  });
});

describe("Think mode: lessons and levels", () => {
  it("has a plan and unique sentence jobs for every question in the bank", () => {
    for (const t of [...t1, ...t2]) {
      expect(planQuestions(t).length).toBeGreaterThanOrEqual(3);
      const s = slotsFor(t, 1);
      expect(new Set(s.map((x) => x.key)).size).toBe(s.length);
      expect(slotsFor(t, 4).length).toBe(new Set(s.map((x) => x.para)).size);
    }
    expect(new Set(CHOICES.map((c) => c.id)).size).toBe(CHOICES.length);
  });

  const sent = (first: number, clues: number, level: 1 | 2 | 3 | 4 = 1): SentenceState => ({ ...emptySentence(level), kept: "x", drafts: ["x"], first: Array(first).fill("vague"), clues });
  it("steps back after clean drafts, forward after hard ones, and stops at 3", () => {
    expect(nextLevel(1, [sent(0, 0), sent(1, 1), sent(0, 0)])).toBe(2);
    expect(nextLevel(1, [sent(0, 0), sent(3, 1), sent(0, 0)])).toBe(1);
    expect(nextLevel(2, [sent(3, 5), sent(4, 4), sent(3, 6)])).toBe(1);
    expect(nextLevel(3, [sent(0, 0), sent(0, 0), sent(0, 0)])).toBe(3);
    expect(suggestLevel([])).toBe(1);
    expect(suggestLevel(Array(10).fill(sent(0, 0, 3)))).toBe(4);
  });

  it("puts the answer together and counts what was fixed", () => {
    const st = emptyState(1);
    st.sentences = { a: { ...sent(1, 2), kept: "One.", open: [] }, b: { ...sent(1, 0), kept: "Two.", open: ["vague"] }, c: { ...sent(0, 0), kept: "Three.", open: [] } };
    expect(assemble([{ key: "a", para: "P" }, { key: "b", para: "P" }, { key: "c", para: "Q" }], st)).toBe("One. Two.\n\nThree.");
    expect(summarise(st)).toMatchObject({ sentences: 3, fixed: { vague: 1 }, open: { vague: 1 } });
  });
});
