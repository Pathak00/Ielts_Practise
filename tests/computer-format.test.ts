import { describe, it, expect } from "vitest";
import { computerWording } from "../lib/cambridge";
import { planFor } from "../lib/schedule";

describe("computer-delivered Reading wording", () => {
  const texts = (lines: ReturnType<typeof computerWording>) => lines.map((l) => ("text" in l ? l.text : "[rows]"));

  it("drops the answer-sheet lines and phrases", () => {
    const out = computerWording([
      { text: "Choose **ONE WORD ONLY** from the passage for each answer." },
      { text: "Write your answers in boxes 1–5 on your answer sheet." },
      { text: "In boxes 6–9 on your answer sheet, write" },
      { rows: [["TRUE", "if the statement agrees with the information"]] },
      { text: "Write the correct number, **i–viii**, in boxes 14–20 on your answer sheet." },
      { text: "Choose the correct letter, **A, B, C** or **D**." },
      { text: "Write the correct letter in boxes 27 and 28 on your answer sheet." },
    ]);
    expect(texts(out)).toEqual([
      "Choose **ONE WORD ONLY** from the passage for each answer.",
      "Write",
      "[rows]",
      "Write the correct number, **i–viii**.",
      "Choose the correct letter, **A, B, C** or **D**.",
    ]);
    expect(texts(out).join(" ")).not.toMatch(/answer sheet/);
  });
});

describe("plan follows the exam format", () => {
  it("computer: Writing is typed", () => {
    const p = planFor("2026-12-13", "2026-12-29", [], {}, "computer");
    expect(p.day[0].title).toMatch(/type/i);
    expect(p.day[0].title).not.toMatch(/paper/);
  });
  it("paper: Writing is on paper", () => {
    expect(planFor("2026-12-13", "2026-12-29", [], {}, "paper").day[0].title).toMatch(/on paper/);
  });
});
