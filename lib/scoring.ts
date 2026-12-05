// Pure scoring helpers — no imports so they can run on client, server and in tests.

export type Section = "listening" | "reading" | "writing" | "speaking";
export const SECTIONS: Section[] = ["listening", "reading", "writing", "speaking"];

/** Official average raw→band table for Listening and Academic Reading (raw out of 40). */
const RAW_TABLE: [min: number, band: number][] = [
  [39, 9],
  [37, 8.5],
  [35, 8],
  [32, 7.5],
  [30, 7],
  [26, 6.5],
  [23, 6],
  [18, 5.5],
  [16, 5],
  [13, 4.5],
  [11, 4],
  // Below 11 the official table is not published consistently; these are extrapolated (see DECISIONS.md).
  [8, 3.5],
  [6, 3],
  [4, 2.5],
  [1, 2],
  [0, 0],
];

export function rawToBand(raw: number): number {
  const r = Math.max(0, Math.min(40, Math.round(raw)));
  for (const [min, band] of RAW_TABLE) if (r >= min) return band;
  return 0;
}

/** For partial drills: scale to /40 and look up. Always "approx." */
export function scaledBand(correct: number, total: number): { pct: number; band: number; approx: true } {
  if (total <= 0) return { pct: 0, band: 0, approx: true };
  const pct = (correct / total) * 100;
  return { pct, band: rawToBand((correct / total) * 40), approx: true };
}

/** Round to nearest 0.5 (halves round up). */
export function roundHalf(x: number): number {
  return Math.round(x * 2 + 1e-9) / 2;
}

/**
 * IELTS overall rounding: mean of 4 sections. x.25 → x.5, x.75 → x+1, otherwise nearest 0.5.
 * Equivalent to: frac < .25 → down, .25 ≤ frac < .75 → .5, frac ≥ .75 → up.
 */
export function roundOverall(mean: number): number {
  const eps = 1e-9;
  const whole = Math.floor(mean + eps);
  const frac = mean - whole;
  if (frac + eps < 0.25) return whole;
  if (frac + eps < 0.75) return whole + 0.5;
  return whole + 1;
}

export function overallBand(bands: { listening: number; reading: number; writing: number; speaking: number }): number {
  return roundOverall((bands.listening + bands.reading + bands.writing + bands.speaking) / 4);
}

export interface CriterionScores {
  /** Task Achievement (T1) / Task Response (T2) */
  ta: number;
  cc: number;
  lr: number;
  gra: number;
}

/** Task band = mean of the 4 criteria (unrounded; display with formatBand). */
export function taskBand(c: CriterionScores): number {
  return (c.ta + c.cc + c.lr + c.gra) / 4;
}

/** Writing band ≈ (T1 + 2×T2)/3 rounded to nearest 0.5. Estimate. */
export function writingBand(t1: number, t2: number): number {
  return roundHalf((t1 + 2 * t2) / 3);
}

export interface SpeakingCriteria {
  fc: number;
  lr: number;
  gra: number;
  pron: number;
}
export function speakingBand(c: SpeakingCriteria): number {
  return roundHalf((c.fc + c.lr + c.gra + c.pron) / 4);
}

/**
 * Smallest half-band each missing section needs so the overall reaches `target`.
 * Overall ≥ target ⇔ mean ≥ target − 0.25.
 * Returns null if impossible (would need > 9) and 0-floored values otherwise.
 */
export function neededForTarget(
  known: Partial<Record<Section, number>>,
  target = 7.5,
): { missing: Section[]; needed: number | null } {
  const missing = SECTIONS.filter((s) => known[s] === undefined || known[s] === null);
  const sumKnown = SECTIONS.reduce((a, s) => a + (known[s] ?? 0), 0);
  const requiredSum = 4 * (target - 0.25);
  if (missing.length === 0) return { missing, needed: null };
  const per = (requiredSum - sumKnown) / missing.length;
  const needed = Math.max(0, Math.ceil(per * 2 - 1e-9) / 2);
  return { missing, needed: needed > 9 ? null : needed };
}

export function formatBand(b: number | null | undefined): string {
  if (b === null || b === undefined || Number.isNaN(b)) return "–";
  return Number.isInteger(b * 2) ? b.toFixed(1) : b.toFixed(2);
}

const SECTION_LETTER: Record<Section, string> = { listening: "L", reading: "R", writing: "W", speaking: "S" };
export function targetSentence(known: Partial<Record<Section, number>>, target = 7.5): string {
  const { missing, needed } = neededForTarget(known, target);
  const have = SECTIONS.filter((s) => !missing.includes(s))
    .map((s) => `${SECTION_LETTER[s]} ${formatBand(known[s])}`)
    .join(" / ");
  if (missing.length === 0) {
    const o = overallBand(known as Record<Section, number>);
    return o >= target ? `Current overall ${formatBand(o)} meets ${target}.` : `Current overall ${formatBand(o)} — ${formatBand(target - o)} short of ${target}.`;
  }
  if (missing.length === 4) return `No scores yet. You need an average of ${formatBand(target - 0.25)} across all four sections.`;
  const names = missing.map((m) => m[0].toUpperCase() + m.slice(1)).join(" and ");
  if (needed === null) return `With ${have}, ${target} is out of reach even with 9 in ${names}.`;
  return `With ${have}, you need ${names} ≥ ${formatBand(needed)}${missing.length > 1 ? " each" : ""}.`;
}
