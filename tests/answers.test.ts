import { describe, it, expect } from "vitest";
import { isCorrect, expandKey, parseNumberedList, scoreMulti } from "@/lib/answers";
import { phaseFor, planFor } from "@/lib/schedule";

describe("answer matching", () => {
  it("case, spaces and trailing punctuation", () => expect(isCorrect("  The River. ", ["the river"])).toBe(true));
  it("alternatives with slash", () => expect(isCorrect("25", ["twenty-five / 25"])).toBe(true));
  it("optional words", () => {
    expect(expandKey("(the) harbour")).toContain("harbour");
    expect(isCorrect("the harbour", ["(the) harbour"])).toBe(true);
    expect(isCorrect("harbour", ["(the) harbour"])).toBe(true);
  });
  it("TFNG abbreviations", () => {
    expect(isCorrect("NG", ["NOT GIVEN"])).toBe(true);
    expect(isCorrect("t", ["TRUE"])).toBe(true);
    expect(isCorrect("false", ["TRUE"])).toBe(false);
  });
  it("numbers with commas and times", () => {
    expect(isCorrect("1500", ["1,500"])).toBe(true);
    expect(isCorrect("9.30", ["9:30"])).toBe(true);
  });
  it("spelling must be exact", () => expect(isCorrect("acommodation", ["accommodation"])).toBe(false));
  it("multi-answer scoring", () => {
    expect(scoreMulti(["B", "D"], ["D", "B"])).toBe(2);
    expect(scoreMulti(["A", "D"], ["B", "D"])).toBe(1);
  });
  it("parses numbered keys", () => {
    expect(parseNumberedList("1 river\n2. 25\n3) B\nC")).toEqual({ 1: "river", 2: "25", 3: "B", 4: "C" });
  });
});

describe("schedule phases (exam 29 Dec 2026)", () => {
  const exam = "2026-12-29";
  it.each([
    ["2026-12-06", "diagnostic"], ["2026-12-07", "diagnostic"], ["2026-12-08", "build"], ["2026-12-18", "build"],
    ["2026-12-19", "mock"], ["2026-12-26", "mock"], ["2026-12-27", "taper"], ["2026-12-28", "taper"], ["2026-12-29", "exam"],
  ])("%s → %s", (d, p) => expect(phaseFor(d, exam)).toBe(p));
  it("Saturday 19 Dec is a full mock", () => expect(planFor("2026-12-19", exam).day[0].title).toMatch(/FULL MOCK/));
  it("Sunday in build = writing", () => expect(planFor("2026-12-13", exam).day[0].title).toMatch(/Writing Task 2/));
  it("adds adaptive drill for weak type", () => {
    const p = planFor("2026-12-14", exam, [{ section: "reading", qType: "tfng", pct: 50 }]);
    expect([...p.day, ...p.night].some((i) => i.adaptive)).toBe(true);
  });
});
