// SM-2 spaced repetition. Pure functions.

export interface SrsState {
  ef: number; // easiness factor, ≥ 1.3
  interval: number; // days
  reps: number; // consecutive successful reviews
  due: string; // YYYY-MM-DD
}

export const NEW_CARD: Omit<SrsState, "due"> = { ef: 2.5, interval: 0, reps: 0 };

/** UI buttons map to SM-2 quality grades. */
export const GRADES = { again: 1, hard: 3, good: 4, easy: 5 } as const;
export type GradeName = keyof typeof GRADES;

export function addDays(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function review(state: Omit<SrsState, "due">, quality: number, today: string): SrsState {
  const q = Math.max(0, Math.min(5, quality));
  let { ef, interval, reps } = state;
  if (q < 3) {
    reps = 0;
    interval = 1;
  } else {
    reps += 1;
    if (reps === 1) interval = 1;
    else if (reps === 2) interval = 6;
    else interval = Math.round(interval * ef);
  }
  ef = Math.max(1.3, ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  ef = Math.round(ef * 100) / 100;
  return { ef, interval, reps, due: addDays(today, interval) };
}
