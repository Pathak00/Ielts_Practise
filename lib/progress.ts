// Personal progress summary for the top of "My progress". Pure: the page passes in the rows.
import { SECTIONS, overallBand, roundHalf, type Section } from "./scoring";
import { addDaysISO, daysBetween } from "./time";

export interface ScoredRow {
  section: string;
  kind: string;
  band: number | null;
  createdAt: string;
}

export interface SkillProgress {
  section: Section;
  /** Score-predictive attempts with a band. */
  count: number;
  /** Mean of the last (up to) 3 attempts, rounded to a half band. null = no scored attempt yet. */
  current: number | null;
  /** current minus the mean of the first attempts; null until there are at least 2. */
  change: number | null;
  /** target minus current (negative = above target). */
  gap: number | null;
  /** Last (up to) 10 bands, oldest first, for the trend line. */
  trend: number[];
  lastDate: string | null;
}

export interface PlanProgress {
  start: string;
  end: string;
  /** 1-based day of the plan today (clamped to 1..totalDays). */
  day: number;
  totalDays: number;
  daysLeft: number;
  hasExam: boolean;
}

export interface ProgressSummary {
  skills: SkillProgress[];
  overall: number | null;
  target: number;
  plan: PlanProgress;
  focus: { section: Section; reason: string } | null;
  history: LevelHistory;
  /** Filled in by the server loader (needs question-level data). */
  weak: WeakSpot[];
}

/** Which attempts predict an exam score (same rule as latestBands; Think-mode "coached" never counts). */
export function isPredictive(r: ScoredRow): boolean {
  if (r.band === null) return false;
  if (r.section === "listening" || r.section === "reading") return ["official", "mock", "test"].includes(r.kind);
  return ["official", "mock", "drill"].includes(r.kind);
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function skillProgress(rows: ScoredRow[], section: Section, target: number): SkillProgress {
  const xs = rows
    .filter((r) => r.section === section && isPredictive(r))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const bands = xs.map((r) => r.band as number);
  if (!bands.length) return { section, count: 0, current: null, change: null, gap: null, trend: [], lastDate: null };
  const current = roundHalf(mean(bands.slice(-3)));
  // "Where you started": the first attempts, never overlapping the recent ones.
  const startN = Math.min(3, Math.floor(bands.length / 2));
  const change = startN > 0 ? current - roundHalf(mean(bands.slice(0, startN))) : null;
  return {
    section,
    count: bands.length,
    current,
    change,
    gap: target - current,
    trend: bands.slice(-10),
    lastDate: xs[xs.length - 1].createdAt.slice(0, 10),
  };
}

/**
 * The plan window. With an exam date it runs from the start to the exam; without one it is the 30-day plan.
 * start = planStart (set at sign-up), else the first study day, else today.
 */
export function planProgress(opts: { today: string; examDate: string; planStart: string; firstStudyDay: string | null; planDays: number }): PlanProgress {
  const start = opts.planStart || opts.firstStudyDay || opts.today;
  const hasExam = !!opts.examDate;
  const end = hasExam ? opts.examDate : addDaysISO(start, opts.planDays - 1);
  const totalDays = Math.max(1, daysBetween(start, end) + 1);
  const day = Math.min(totalDays, Math.max(1, daysBetween(start, opts.today) + 1));
  return { start, end, day, totalDays, daysLeft: Math.max(0, daysBetween(opts.today, end)), hasExam };
}

export function summarise(rows: ScoredRow[], target: number, plan: PlanProgress): ProgressSummary {
  const skills = SECTIONS.map((s) => skillProgress(rows, s, target));
  const cur = Object.fromEntries(skills.map((k) => [k.section, k.current])) as Record<Section, number | null>;
  const overall = SECTIONS.every((s) => cur[s] !== null) ? overallBand(cur as Record<Section, number>) : null;

  let focus: ProgressSummary["focus"] = null;
  const untested = skills.find((k) => k.count === 0);
  if (untested) {
    focus = { section: untested.section, reason: `No ${cap(untested.section)} score yet. Take one full test so the plan knows your level.` };
  } else {
    const worst = [...skills].sort((a, b) => (b.gap ?? 0) - (a.gap ?? 0))[0];
    if (worst && (worst.gap ?? 0) > 0)
      focus = { section: worst.section, reason: `${cap(worst.section)} is furthest from your target: ${worst.current?.toFixed(1)} now, ${target.toFixed(1)} needed.` };
  }
  return { skills, overall, target, plan, focus, history: levelHistory(rows), weak: [] };
}

export interface LevelHistory {
  dates: string[];
  series: { section: Section; values: (number | null)[]; /** true on dates this skill was actually tested */ tested: boolean[] }[];
}

/**
 * Each skill's level on every study date: the mean of its last 3 score-predictive tests up to that day,
 * carried forward between tests (null before the first). Lets the skills be compared on one chart.
 */
export function levelHistory(rows: ScoredRow[]): LevelHistory {
  const xs = rows.filter(isPredictive).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const dates = [...new Set(xs.map((r) => r.createdAt.slice(0, 10)))];
  const series = SECTIONS.map((section) => {
    const mine = xs.filter((r) => r.section === section);
    const days = new Set(mine.map((r) => r.createdAt.slice(0, 10)));
    return {
      section,
      tested: dates.map((d) => days.has(d)),
      values: dates.map((d) => {
        const upTo = mine.filter((r) => r.createdAt.slice(0, 10) <= d).map((r) => r.band as number);
        return upTo.length ? roundHalf(mean(upTo.slice(-3))) : null; // half bands, like the skill cards
      }),
    };
  });
  return { dates, series };
}

export interface WeakSpot {
  section: Section;
  title: string;
  detail: string;
  href: string;
}

const WRITING_CRIT: Record<string, { name: string; href: string; tip: string }> = {
  ta: { name: "Answering the task fully", href: "/writing/structures", tip: "cover every part of the question with a clear position or overview" },
  cc: { name: "Organisation and linking", href: "/writing/structures", tip: "one idea per paragraph, clear topic sentences, varied linking" },
  lr: { name: "Vocabulary", href: "/vocab", tip: "precise topic words and collocations instead of repeating basic ones" },
  gra: { name: "Grammar", href: "/tracker/mistakes?section=writing", tip: "fix your repeated grammar errors and mix in complex sentences" },
};
const SPEAKING_CRIT: Record<string, { name: string; tip: string }> = {
  fc: { name: "Fluency", tip: "keep talking with fewer pauses; extend answers with reasons and examples" },
  lr: { name: "Vocabulary", tip: "use topic words and a few idiomatic phrases naturally" },
  gra: { name: "Grammar", tip: "use a range of tenses and complex sentences without errors" },
  pron: { name: "Pronunciation", tip: "clear word stress and intonation; slow down slightly" },
};

const lastN = (n: number) => (n === 1 ? "last marked answer" : `last ${n} marked answers`);

/** Mean of each criterion over the last 3 marked answers; returns the lowest one. */
function lowestCriterion(rows: Record<string, number | string>[], keys: string[]): { key: string; band: number; n: number } | null {
  const last = rows.slice(-3);
  if (!last.length) return null;
  return keys
    .map((k) => ({ key: k, band: roundHalf(mean(last.map((r) => Number(r[k])))), n: last.length }))
    .sort((a, b) => a.band - b.band)[0];
}

/**
 * What to practise next, across skills (at most `max`):
 * Reading/Listening question types under 70% (4+ questions), then the lowest Writing and Speaking criterion if below target.
 */
export function weakSpots(input: {
  accuracy: { section: string; qType: string; total: number; pct: number }[];
  writing: Record<string, number | string>[];
  speaking: Record<string, number | string>[];
  target: number;
  typeLabel: (section: string, qType: string) => string;
  max?: number;
}): WeakSpot[] {
  const out: WeakSpot[] = [];
  const types = input.accuracy.filter((a) => a.total >= 4 && a.pct < 70 && (a.section === "reading" || a.section === "listening")).sort((a, b) => a.pct - b.pct);
  for (const t of types.slice(0, 3))
    out.push({
      section: t.section as Section,
      title: input.typeLabel(t.section, t.qType),
      detail: `${Math.floor(t.pct)}% correct over ${t.total} questions. Aim for 70%+.`,
      href: t.section === "reading" ? `/reading?type=${encodeURIComponent(t.qType)}` : "/tracker/mistakes?section=listening",
    });
  const w = lowestCriterion(input.writing, ["ta", "cc", "lr", "gra"]);
  if (w && w.band < input.target) {
    const c = WRITING_CRIT[w.key];
    out.push({ section: "writing", title: c.name, detail: `${w.band.toFixed(1)} in your ${lastN(w.n)}: ${c.tip}.`, href: c.href });
  }
  const s = lowestCriterion(input.speaking, ["fc", "lr", "gra", "pron"]);
  if (s && s.band < input.target) {
    const c = SPEAKING_CRIT[s.key];
    out.push({ section: "speaking", title: c.name, detail: `${s.band.toFixed(1)} in your ${lastN(s.n)}: ${c.tip}.`, href: "/speaking" });
  }
  return out.slice(0, input.max ?? 5);
}
