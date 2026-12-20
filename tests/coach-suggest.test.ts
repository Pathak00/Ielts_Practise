import { describe, it, expect } from "vitest";
import fs from "fs";
import { checkSentence, splitSentences, type Finding } from "@/lib/coach/rules";
import { applyOption, diffWords, figuresKept, findOnce, liveFindings, locate, preview, questionsOnly, shiftFinding, shiftForEdit, stillValid, toSuggestions, typingWord } from "@/lib/coach/suggest";
import type { Task2 } from "@/lib/content-schemas";

const lexicon = new Map(fs.readFileSync("lib/coach/words.txt", "utf8").split(/\s+/).filter(Boolean).map((w) => [w, 2] as [string, number]));
const t2 = JSON.parse(fs.readFileSync("content/writing-task2.json", "utf8")) as Task2[];
const SENT = "People use there own cars and rent accounted to 35%.";
const sugs = (text: string, task: 1 | 2 = 1) => toSuggestions(text, checkSentence(text, { task, role: "free", promptText: "", lexicon }));
const by = (text: string, rule: string) => sugs(text).find((s) => s.rule === rule)!;

describe("Suggestions: replacements hit exactly the right range", () => {
  it("fixes there/their and account for in the test sentence, each in its own range", () => {
    const a = by(SENT, "there-their");
    expect(a.original).toBe("there own");
    expect(a.options).toHaveLength(1);
    expect(applyOption(SENT, a.options[0])).toBe("People use their own cars and rent accounted to 35%.");
    const b = by(SENT, "account");
    expect(applyOption(SENT, b.options[0])).toBe("People use there own cars and rent accounted for 35%.");
    expect(preview(SENT, b, b.options[0])).toEqual({ before: "accounted to", after: "accounted for" });
  });

  it.each([
    ["The graph show a rise.", "agreement", "The graph shows a rise."],
    ["People who has cars pay more.", "agreement", "People who have cars pay more."],
    ["It was an university.", "a-an", "It was a university."],
    ["It was a increase.", "a-an", "It was an increase."],
    ["Visits rose in year 2015.", "year-word", "Visits rose in 2015."],
    ["However the figure fell.", "intro-comma", "However, the figure fell."],
    ["The figure is higher then before.", "then-than", "The figure is higher than before."],
    ["Prices can to rise.", "modal", "Prices can rise."],
    ["The goverment paid.", "spelling", "The government paid."],
    ["the figure fell.", "capital", "The figure fell."],
    ["Rent accounted around 35%.", "account", "Rent accounted for around 35%."],
  ])("%s → %s", (text, rule, want) => {
    expect(applyOption(text, by(text, rule).options[0])).toBe(want);
  });

  it("offers choices with notes where two forms are right, and only a question where it is not certain", () => {
    const y = by("Visits rose in year 2015.", "year-word");
    expect(y.options.map((o) => o.text)).toEqual(["in 2015", "in the year 2015"]);
    expect(y.options.every((o) => o.note)).toBe(true);
    expect(by("The figure reached it's peak.", "its").options).toHaveLength(0); // its or it is: the student decides
    expect(by("Informations was useful.", "agreement").options).toHaveLength(0); // the noun is wrong, not the verb
  });

  it("finds each of several repeated words in its own place", () => {
    const t = "There own car and there own bike.";
    const list = sugs(t).filter((s) => s.rule === "there-their");
    expect(list.map((s) => s.start)).toEqual([0, 18]);
    expect(new Set(list.map((s) => s.key)).size).toBe(2);
    expect(applyOption(t, list[1].options[0])).toBe("There own car and their own bike.");
    expect(applyOption(t, list[0].options[0])).toBe("Their own car and there own bike.");
  });

  it("finds a quoted phrase only when it appears exactly once", () => {
    expect(findOnce("a b a", "a")).toBe(-1);
    expect(findOnce("a b a", "b")).toBe(2);
    expect(findOnce("aaa", "aa")).toBe(-1);
    expect(findOnce("abc", "x")).toBe(-1);
  });

  it("places findings correctly in a paragraph with double spaces and line breaks", () => {
    const text = "Cars  are common.\nPeople use there own cars.";
    const parts = splitSentences(text);
    const seg = locate(text, parts[1], locate(text, parts[0], 0).end);
    const piece = text.slice(seg.start, seg.end);
    expect(piece).toBe("People use there own cars.");
    const f = checkSentence(piece, { task: 1, role: "free", promptText: "" }).map((x) => shiftFinding(x, seg.start, piece.length));
    const s = toSuggestions(text, f).find((x) => x.rule === "there-their")!;
    expect(text.slice(s.start, s.end)).toBe("there own");
    expect(applyOption(text, s.options[0])).toBe("Cars  are common.\nPeople use their own cars.");
  });
});

describe("Suggestions: outdated ones are dropped", () => {
  it("drops a suggestion when its words are edited, and moves it when the edit is elsewhere", () => {
    const [s] = sugs(SENT).filter((x) => x.rule === "there-their");
    const inside = SENT.replace("there own", "there very own");
    expect(shiftForEdit(SENT, inside, [s])).toHaveLength(0);
    const before = "Today " + SENT;
    const moved = shiftForEdit(SENT, before, [s]);
    expect(moved).toHaveLength(1);
    expect(before.slice(moved[0].start, moved[0].end)).toBe("there own");
    expect(applyOption(before, moved[0].options[0])).toBe("Today People use their own cars and rent accounted to 35%.");
    const after = SENT + " More text.";
    expect(shiftForEdit(SENT, after, [s])[0].start).toBe(s.start);
  });

  it("drops a suggestion when the word next to it keeps growing", () => {
    const t = "It was an university";
    const [s] = sugs(t).filter((x) => x.rule === "a-an");
    expect(shiftForEdit(t, "It was an university today", [s])).toHaveLength(1); // a new word after it: still valid
    expect(shiftForEdit(t, "It was an universityx", [s])).toHaveLength(0); // its own word changed
    const an = toSuggestions("an university", checkSentence("an university", { task: 1, role: "free", promptText: "" })).filter((x) => x.rule === "a-an");
    expect(an).toHaveLength(1);
    expect(shiftForEdit("an university", "an universit", an)).toHaveLength(0);
  });

  it("knows when the text no longer matches", () => {
    const [s] = sugs(SENT).filter((x) => x.rule === "account");
    expect(stillValid(SENT, s)).toBe(true);
    expect(stillValid(SENT.replace("accounted to", "accounted at"), s)).toBe(false);
  });
});

describe("Suggestions: figures are never changed", () => {
  it("keeps every number", () => {
    expect(figuresKept("accounted to 35%", "accounted for 35%")).toBe(true);
    expect(figuresKept("rose to 35%", "rose to 36%")).toBe(false);
    expect(figuresKept("13 percentage", "13 percentage points")).toBe(true);
    expect(figuresKept("in year 2015", "in 2015")).toBe(true);
    expect(figuresKept("about 35%", "about 35% and 10%")).toBe(false);
  });

  it("drops any replacement that would add or change a figure", () => {
    const text = "Rent was 35% of costs.";
    const f: Finding = { id: "test", crit: "TR", start: 9, end: 12, question: "q", clue: "c", directions: [], fixes: [{ start: 9, end: 12, text: "36%" }, { start: 9, end: 12, text: "35 %" }] };
    const [s] = toSuggestions(text, [f]);
    expect(s.options.map((o) => o.text)).toEqual(["35 %"]);
  });

  it("no rule replacement changes a figure in the test sentences", () => {
    for (const t of [SENT, "Coal fell by 13 percentage.", "Visits rose in year 2015 to 40,000.", "The graph show 25 percentages in 1990."])
      for (const s of sugs(t)) for (const o of s.options) {
        const p = preview(t, s, o);
        expect(figuresKept(p.before, p.after)).toBe(true);
      }
  });
});

describe("Suggestions: what shows while typing", () => {
  it("never flags the word still being typed, or a missing full stop", () => {
    const t = "People use there own";
    expect(typingWord(t, t.length)).toEqual([17, 20]);
    const fs_ = checkSentence(t, { task: 1, role: "free", promptText: "" });
    expect(fs_.some((f) => f.id === "full-stop")).toBe(true);
    const live = liveFindings(t, fs_, t.length);
    expect(live.some((f) => f.id === "full-stop")).toBe(false);
    expect(live.some((f) => f.id === "there-their")).toBe(false); // "own" may still be "owner"
    expect(liveFindings(t + " ", fs_, t.length + 1).some((f) => f.id === "there-their")).toBe(true);
  });

  it("shows remarks about the whole sentence only once it has ended", () => {
    const t = "Cars are good";
    const f = checkSentence(t, { task: 2, role: "explain", promptText: "" });
    const wholeIds = (text: string) => liveFindings(text, checkSentence(text, { task: 2, role: "free", promptText: "" }), text.length).filter((x) => x.end === 0 && !x.fixes).map((x) => x.id);
    expect(f.length).toBeGreaterThan(0);
    expect(wholeIds("Traffic causes traffic jams and more traffic")).toEqual([]);
    expect(wholeIds("Traffic causes traffic jams and more traffic.")).toContain("repetition");
  });

  it("stays quiet, with no replacement offered, on the app's own model answers", () => {
    let n = 0, flagged = 0, fixed = 0;
    for (const t of t2)
      for (const s of splitSentences(t.modelAnswer)) {
        n++;
        const live = liveFindings(s, checkSentence(s, { task: 2, role: "free", promptText: t.prompt, lexicon }), s.length);
        if (live.length) flagged++;
        if (live.some((f) => f.fixes?.length)) fixed++;
      }
    expect(flagged / n).toBeLessThan(0.07);
    expect(fixed).toBe(0);
  });
});

describe("Questions only", () => {
  it("gets no replacements at all", () => {
    const f = questionsOnly(checkSentence(SENT, { task: 1, role: "free", promptText: "", lexicon }));
    expect(f.length).toBeGreaterThan(0);
    const shown = JSON.stringify(f.map(({ question, clue, directions }) => [question, clue, directions]));
    expect(shown).not.toMatch(/\btheir\b|accounted for/);
    expect(f.every((x) => !("fixes" in x) && !("reason" in x) && !("scope" in x))).toBe(true);
  });

  it("shows the difference word by word", () => {
    const d = diffWords("there own", "their own");
    expect(d.before).toEqual([{ t: "there", changed: true }, { t: " own", changed: false }]);
    expect(d.after).toEqual([{ t: "their", changed: true }, { t: " own", changed: false }]);
  });
});
