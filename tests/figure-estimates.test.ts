import { describe, it, expect } from "vitest";
import { describeVisual } from "@/lib/visual-text";
import { writingUserPrompt, rewriteUserPrompt, writingCopyPrompt, FIGURE_ACCURACY_RULES } from "@/lib/prompts";

// The marker sees exact data; the candidate only sees the chart. These tests pin the cues that stop
// the marker docking Task Achievement for reasonable eyeball estimates.
describe("Task 1 figure estimates", () => {
  it("says which charts print their values and which must be read off the axis", () => {
    const line = describeVisual({ kind: "line", unit: "%", xLabels: ["2000", "2010"], series: [{ name: "A", values: [12.4, 37.9] }] } as never);
    expect(line).toContain("NO numbers");
    const vbar = describeVisual({ kind: "bar", unit: "%", categories: ["x"], series: [{ name: "A", values: [3] }] } as never);
    expect(vbar).toContain("NO numbers");
    const hbar = describeVisual({ kind: "bar", unit: "%", horizontal: true, categories: ["x"], series: [{ name: "A", values: [3] }] } as never);
    expect(hbar).toContain("printed on the visual");
    const pie = describeVisual({ kind: "pie", charts: [{ title: "P", slices: [{ label: "a", value: 60 }] }] } as never);
    expect(pie).toContain("printed on the visual");
  });

  it("puts the tolerance rule in Task 1 marking and rewrite prompts only", () => {
    const t1 = { task: 1 as const, promptText: "The graph shows...", visualDescription: "Line graph" };
    const t2 = { task: 2 as const, promptText: "Discuss..." };
    expect(writingUserPrompt(t1, "ans", false)).toContain(FIGURE_ACCURACY_RULES);
    expect(rewriteUserPrompt(t1, "ans")).toContain(FIGURE_ACCURACY_RULES);
    expect(writingCopyPrompt("rubric", t1, "ans", false)).toContain(FIGURE_ACCURACY_RULES);
    expect(writingUserPrompt(t2, "ans", false)).not.toContain(FIGURE_ACCURACY_RULES);
    expect(rewriteUserPrompt(t2, "ans")).not.toContain(FIGURE_ACCURACY_RULES);
  });
});
