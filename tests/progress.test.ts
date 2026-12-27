import { describe, expect, it } from "vitest";
import { levelHistory, planProgress, skillProgress, summarise, weakSpots, type ScoredRow } from "@/lib/progress";

const r = (section: string, band: number | null, day: number, kind = "official"): ScoredRow => ({
  section,
  kind,
  band,
  createdAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00.000Z`,
});

describe("skillProgress", () => {
  it("averages the last 3 and compares with where you started", () => {
    const rows = [r("reading", 5.5, 1), r("reading", 6, 2), r("reading", 6, 3), r("reading", 6.5, 4), r("reading", 7, 5), r("reading", 7, 6)];
    const k = skillProgress(rows, "reading", 7.5);
    expect(k.current).toBe(7); // mean(6.5, 7, 7) = 6.83 -> 7
    expect(k.change).toBe(1); // start mean(5.5, 6, 6) = 5.83 -> 6
    expect(k.gap).toBe(0.5);
    expect(k.count).toBe(6);
    expect(k.lastDate).toBe("2026-12-06");
  });

  it("ignores drills for Listening/Reading, Think-mode answers and unscored rows", () => {
    const rows = [r("listening", 4, 1, "drill"), r("listening", 6, 2), r("writing", 8, 3, "coached"), r("writing", null, 4)];
    expect(skillProgress(rows, "listening", 7).count).toBe(1);
    expect(skillProgress(rows, "writing", 7).current).toBeNull();
  });

  it("needs two tests before showing a change", () => {
    expect(skillProgress([r("speaking", 6, 1, "drill")], "speaking", 7).change).toBeNull();
    expect(skillProgress([r("speaking", 6, 1), r("speaking", 6.5, 2)], "speaking", 7).change).toBe(0.5);
  });
});

describe("planProgress", () => {
  it("runs 30 days from sign-up when no exam is booked", () => {
    const p = planProgress({ today: "2026-12-27", examDate: "", planStart: "2026-12-27", firstStudyDay: null, planDays: 30 });
    expect(p).toMatchObject({ day: 1, totalDays: 30, daysLeft: 29, end: "2027-01-25", hasExam: false });
  });

  it("counts down to the exam, starting from the first study day for old accounts", () => {
    const p = planProgress({ today: "2026-12-27", examDate: "2026-12-29", planStart: "", firstStudyDay: "2026-12-10", planDays: 30 });
    expect(p).toMatchObject({ start: "2026-12-10", day: 18, totalDays: 20, daysLeft: 2, hasExam: true });
  });

  it("clamps after the exam date", () => {
    const p = planProgress({ today: "2027-01-05", examDate: "2026-12-29", planStart: "2026-12-01", firstStudyDay: null, planDays: 30 });
    expect(p.day).toBe(p.totalDays);
    expect(p.daysLeft).toBe(0);
  });
});

describe("summarise", () => {
  const plan = planProgress({ today: "2026-12-27", examDate: "", planStart: "2026-12-27", firstStudyDay: null, planDays: 30 });

  it("asks for a first test in an untested skill before anything else", () => {
    const s = summarise([r("listening", 6, 1), r("reading", 6, 1), r("writing", 6, 1)], 7, plan);
    expect(s.overall).toBeNull();
    expect(s.focus?.section).toBe("speaking");
  });

  it("predicts the overall band and points at the skill furthest from target", () => {
    const s = summarise([r("listening", 7.5, 1), r("reading", 7, 1), r("writing", 6, 1), r("speaking", 6.5, 1)], 7, plan);
    expect(s.overall).toBe(7); // mean 6.75 -> 7
    expect(s.focus?.section).toBe("writing");
  });

  it("has no focus when every skill meets the target", () => {
    const s = summarise([r("listening", 8, 1), r("reading", 8, 1), r("writing", 7.5, 1), r("speaking", 7.5, 1)], 7.5, plan);
    expect(s.focus).toBeNull();
  });
});

describe("levelHistory", () => {
  it("carries each skill's last-3 average forward across all test dates", () => {
    const h = levelHistory([r("reading", 6, 1), r("listening", 7, 2), r("reading", 7, 3), r("reading", 8, 3), r("listening", 4, 4, "drill")]);
    expect(h.dates).toEqual(["2026-12-01", "2026-12-02", "2026-12-03"]); // the drill adds no date
    expect(h.series.find((s) => s.section === "reading")!.values).toEqual([6, 6, 7]);
    expect(h.series.find((s) => s.section === "listening")!.values).toEqual([null, 7, 7]);
    expect(h.series.find((s) => s.section === "speaking")!.values).toEqual([null, null, null]);
    expect(h.series.find((s) => s.section === "reading")!.tested).toEqual([true, false, true]);
  });
});

describe("weakSpots", () => {
  const label = (_s: string, q: string) => q.toUpperCase();
  it("lists weak question types first, then the lowest writing and speaking criteria below target", () => {
    const w = weakSpots({
      accuracy: [
        { section: "reading", qType: "tfng", total: 12, pct: 50 },
        { section: "listening", qType: "map", total: 3, pct: 0 }, // too few answers
        { section: "reading", qType: "mcq", total: 10, pct: 90 }, // fine
      ],
      writing: [{ date: "2026-12-01", ta: 6, cc: 6, lr: 6.5, gra: 5 }, { date: "2026-12-02", ta: 6, cc: 6.5, lr: 6, gra: 5.5 }],
      speaking: [{ date: "2026-12-03", fc: 7.5, lr: 7.5, gra: 7.5, pron: 7.5, wpm: 130 }],
      target: 7,
      typeLabel: label,
    });
    expect(w.map((x) => [x.section, x.title])).toEqual([["reading", "TFNG"], ["writing", "Grammar"]]); // speaking meets target
    expect(w[0].href).toBe("/reading?type=tfng");
    expect(w[1].detail).toMatch(/^5\.5 in your last 2/);
  });
});
