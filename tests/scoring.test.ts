import { describe, it, expect } from "vitest";
import { rawToBand, roundOverall, writingBand, taskBand, neededForTarget, scaledBand, overallBand, targetSentence } from "@/lib/scoring";
import { review, NEW_CARD } from "@/lib/srs";

describe("rawToBand", () => {
  const cases: [number, number][] = [
    [40, 9], [39, 9], [38, 8.5], [37, 8.5], [36, 8], [35, 8], [34, 7.5], [32, 7.5],
    [31, 7], [30, 7], [29, 6.5], [26, 6.5], [25, 6], [23, 6], [22, 5.5], [18, 5.5],
    [17, 5], [16, 5], [15, 4.5], [13, 4.5], [12, 4], [11, 4],
  ];
  it.each(cases)("raw %i → band %f", (raw, band) => expect(rawToBand(raw)).toBe(band));
  it("scales partial drills", () => {
    const s = scaledBand(10, 13); // 30.8/40 → 31 → 7
    expect(s.band).toBe(7);
    expect(s.approx).toBe(true);
  });
});

describe("roundOverall", () => {
  it.each([
    [6.25, 6.5], [6.75, 7], [6.125, 6], [3.875, 4], [6.0, 6], [6.5, 6.5], [6.625, 6.5], [6.375, 6.5], [7.125, 7], [7.25, 7.5],
  ])("%f → %f", (m, r) => expect(roundOverall(m)).toBe(r));
  it("overall from 4 sections", () => {
    expect(overallBand({ listening: 8, reading: 7.5, writing: 6.5, speaking: 7 })).toBe(7.5); // 7.25 → 7.5
    expect(overallBand({ listening: 6.5, reading: 6.5, writing: 5.5, speaking: 6 })).toBe(6.0); // 6.125 → 6
  });
});

describe("writing weighting", () => {
  it("task band is mean of criteria", () => {
    expect(taskBand({ ta: 6, cc: 7, lr: 6, gra: 7 })).toBe(6.5);
  });
  it("T2 counts double", () => {
    expect(writingBand(6, 7)).toBe(6.5); // 20/3 = 6.67 → 6.5
    expect(writingBand(7, 6)).toBe(6.5); // 19/3 = 6.33 → 6.5
    expect(writingBand(5, 7)).toBe(6.5); // 19/3
    expect(writingBand(6, 6.5)).toBe(6.5); // 6.33
    expect(writingBand(8, 7)).toBe(7.5); // 7.33 → 7.5
  });
});

describe("target tracker", () => {
  it("example from spec", () => {
    expect(neededForTarget({ listening: 8, reading: 7.5, speaking: 7 }, 7.5)).toEqual({ missing: ["writing"], needed: 6.5 });
    expect(targetSentence({ listening: 8, reading: 7.5, speaking: 7 }, 7.5)).toContain("Writing ≥ 6.5");
  });
  it("impossible target", () => {
    expect(neededForTarget({ listening: 4, reading: 4, speaking: 4 }, 7.5).needed).toBeNull();
  });
});

describe("SM-2", () => {
  it("first reviews 1 then 6 days", () => {
    const a = review(NEW_CARD, 4, "2026-12-08");
    expect(a.interval).toBe(1);
    expect(a.due).toBe("2026-12-09");
    const b = review(a, 4, "2026-12-09");
    expect(b.interval).toBe(6);
    expect(b.due).toBe("2026-12-15");
    const c = review(b, 4, "2026-12-15");
    expect(c.interval).toBe(Math.round(6 * b.ef));
  });
  it("failure resets", () => {
    const a = review({ ef: 2.5, interval: 15, reps: 4 }, 1, "2026-12-08");
    expect(a.reps).toBe(0);
    expect(a.interval).toBe(1);
    expect(a.ef).toBeLessThan(2.5);
  });
  it("ef never drops below 1.3", () => {
    let s = { ...NEW_CARD };
    for (let i = 0; i < 20; i++) s = review(s, 0, "2026-12-08");
    expect(s.ef).toBe(1.3);
  });
});
