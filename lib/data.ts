import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { todayKTM, nowKTM, addDaysISO } from "./time";
import type { Section } from "./scoring";
import { overallBand, SECTIONS } from "./scoring";
import { CAM_SKILLS, camIdFromTitle, nextCamTest, type CamPick, type CamSkill } from "./cambridge-plan";

export type AttemptInput = typeof schema.attempts.$inferInsert;

export function slotNow(): "day" | "night" {
  return nowKTM().hour < 17 ? "day" : "night";
}

export function saveAttempt(a: Omit<AttemptInput, "createdAt"> & { createdAt?: string }): number {
  const db = getDb();
  const row = db
    .insert(schema.attempts)
    .values({ ...a, createdAt: a.createdAt ?? new Date().toISOString() })
    .returning({ id: schema.attempts.id })
    .get();
  if (a.durationSec && a.durationSec > 0) logActivity(a.section, a.durationSec / 60);
  if (a.contentId) markUsed(a.contentId, a.section);
  return row.id;
}

export function updateAttempt(id: number, patch: Partial<AttemptInput>) {
  getDb().update(schema.attempts).set(patch).where(eq(schema.attempts.id, id)).run();
}

export function getAttempt(id: number) {
  return getDb().select().from(schema.attempts).where(eq(schema.attempts.id, id)).get();
}

/** Listening/Reading results that can be replaced or removed by the user (mock parts stay with their mock). */
export const EDITABLE_SECTIONS = ["listening", "reading"] as const;

function editableAttempt(id: number) {
  const a = getAttempt(id);
  if (!a) throw new Error("That saved result no longer exists.");
  if (!(EDITABLE_SECTIONS as readonly string[]).includes(a.section)) throw new Error("Only Listening and Reading results can be changed here.");
  if (a.mockId) throw new Error("This result is part of a mock test, so it can't be changed on its own.");
  return a;
}

/** The latest saved (non-mock) result for the same book test, e.g. CAM19-T2-L. */
export function findSavedAttempt(section: string, contentId: string) {
  return getDb()
    .select()
    .from(schema.attempts)
    .where(and(eq(schema.attempts.section, section), eq(schema.attempts.contentId, contentId), sql`${schema.attempts.mockId} IS NULL`))
    .orderBy(desc(schema.attempts.createdAt))
    .limit(1)
    .get();
}

/** Overwrite a saved result in place: same id and date, new score and question results (old mistakes are replaced). */
export function replaceAttemptResult(id: number, patch: Pick<AttemptInput, "raw" | "total" | "band" | "title" | "details"> & { durationSec?: number }) {
  const a = editableAttempt(id);
  updateAttempt(id, {
    ...patch,
    durationSec: patch.durationSec ?? a.durationSec,
    details: { ...(patch.details ?? {}), replacedAt: new Date().toISOString(), previous: { raw: a.raw, band: a.band } },
  });
  return a;
}

/**
 * Undo a save: removes the result, its question results and its mistakes, and the "done" mark it gave the
 * daily plan. Study minutes stay in the activity log (the time was really spent).
 */
export function deleteAttempt(id: number) {
  const a = editableAttempt(id);
  const db = getDb();
  db.transaction((tx) => {
    tx.delete(schema.questionResults).where(eq(schema.questionResults.attemptId, id)).run();
    tx.delete(schema.mistakes).where(eq(schema.mistakes.attemptId, id)).run();
    if (a.contentId) {
      const t = Date.parse(a.createdAt);
      const lo = new Date(t - 10_000).toISOString();
      const hi = new Date(t + 10_000).toISOString();
      tx.delete(schema.contentUsage)
        .where(and(eq(schema.contentUsage.contentId, a.contentId), sql`${schema.contentUsage.usedAt} BETWEEN ${lo} AND ${hi}`))
        .run();
    }
    tx.delete(schema.attempts).where(eq(schema.attempts.id, id)).run();
  });
  return a;
}

export function logActivity(section: string, minutes: number) {
  if (minutes <= 0) return;
  getDb()
    .insert(schema.activity)
    .values({ date: todayKTM(), section, minutes: Math.round(minutes * 10) / 10, slot: slotNow(), createdAt: new Date().toISOString() })
    .run();
}

export function markUsed(contentId: string, kind: string) {
  getDb().insert(schema.contentUsage).values({ contentId, kind, usedAt: new Date().toISOString() }).run();
}

export function usedContentIds(): Map<string, string> {
  const rows = getDb().select().from(schema.contentUsage).orderBy(schema.contentUsage.usedAt).all();
  const m = new Map<string, string>();
  for (const r of rows) m.set(r.contentId, r.usedAt);
  return m;
}

/** Pick the least-recently-used item (never-used first). */
export function pickFresh<T extends { id: string }>(items: T[]): T | undefined {
  if (!items.length) return undefined;
  const used = usedContentIds();
  const sorted = [...items].sort((a, b) => (used.get(a.id) ?? "").localeCompare(used.get(b.id) ?? ""));
  return sorted[0];
}

export interface QResultInput {
  qType: string;
  qNum: number;
  correct: boolean;
  myAnswer?: string;
  correctAnswer?: string;
  reason?: string;
}

export function saveQuestionResults(attemptId: number, section: Section, results: QResultInput[], source: string) {
  const db = getDb();
  const now = new Date().toISOString();
  db.delete(schema.questionResults).where(eq(schema.questionResults.attemptId, attemptId)).run();
  db.delete(schema.mistakes).where(and(eq(schema.mistakes.attemptId, attemptId), eq(schema.mistakes.section, section))).run();
  for (const r of results) {
    db.insert(schema.questionResults).values({ attemptId, section, ...r, createdAt: now }).run();
    if (!r.correct)
      db.insert(schema.mistakes)
        .values({
          section,
          qType: r.qType,
          myAnswer: r.myAnswer ?? "",
          correctAnswer: r.correctAnswer ?? "",
          reason: r.reason ?? null,
          source,
          attemptId,
          createdAt: now,
        })
        .run();
  }
}

export function addMistakes(
  section: Section,
  items: { qType?: string; myAnswer?: string; correctAnswer?: string; reason?: string; note?: string }[],
  source: string,
  attemptId?: number,
) {
  const db = getDb();
  const now = new Date().toISOString();
  for (const m of items) db.insert(schema.mistakes).values({ section, ...m, source, attemptId, createdAt: now }).run();
}

export function addVocabUpgrades(items: { word: string; meaning: string; collocations: string[]; example: string }[], topic = "upgrade") {
  const db = getDb();
  const now = new Date().toISOString();
  for (const v of items) {
    const id = "U-" + v.word.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
    db.insert(schema.vocab)
      .values({
        id,
        word: v.word,
        meaning: v.meaning,
        collocations: v.collocations,
        example: v.example,
        topic,
        origin: "upgrade",
        due: todayKTM(),
        createdAt: now,
      })
      .onConflictDoNothing()
      .run();
  }
}

/** Latest band per section. L/R prefer score-predictive (official/mock) attempts. */
export function latestBands() {
  const db = getDb();
  const out: Partial<Record<Section, { band: number; kind: string; date: string; approx: boolean }>> = {};
  for (const s of SECTIONS) {
    const kinds = s === "listening" || s === "reading" ? ["official", "mock", "test"] : ["official", "mock", "drill"];
    const row = db
      .select()
      .from(schema.attempts)
      .where(and(eq(schema.attempts.section, s), inArray(schema.attempts.kind, kinds), sql`${schema.attempts.band} IS NOT NULL`))
      .orderBy(desc(schema.attempts.createdAt))
      .limit(1)
      .get();
    if (row && row.band !== null) out[s] = { band: row.band, kind: row.kind, date: row.createdAt, approx: row.approx };
  }
  const known = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v!.band])) as Partial<Record<Section, number>>;
  const predicted = SECTIONS.every((s) => known[s] !== undefined) ? overallBand(known as Record<Section, number>) : null;
  return { bands: out, known, predicted };
}

export function streakInfo() {
  const db = getDb();
  const days = new Set(
    db
      .select({ date: schema.activity.date })
      .from(schema.activity)
      .all()
      .map((r) => r.date),
  );
  const today = todayKTM();
  let d = days.has(today) ? today : addDaysISO(today, -1);
  let streak = 0;
  while (days.has(d)) {
    streak++;
    d = addDaysISO(d, -1);
  }
  // sessions this week (Sun–Sat), counting distinct (date, slot)
  const wd = new Date(today + "T00:00:00Z").getUTCDay();
  const weekStart = addDaysISO(today, -wd);
  const sessions = db
    .selectDistinct({ date: schema.activity.date, slot: schema.activity.slot })
    .from(schema.activity)
    .where(sql`${schema.activity.date} >= ${weekStart}`)
    .all().length;
  return { streak, sessionsThisWeek: sessions, practisedToday: days.has(today) };
}

export function accuracyByType(section?: Section) {
  const db = getDb();
  const rows = db
    .select({
      section: schema.questionResults.section,
      qType: schema.questionResults.qType,
      total: sql<number>`count(*)`,
      correct: sql<number>`sum(${schema.questionResults.correct})`,
    })
    .from(schema.questionResults)
    .where(section ? eq(schema.questionResults.section, section) : undefined)
    .groupBy(schema.questionResults.section, schema.questionResults.qType)
    .all();
  return rows
    .map((r) => ({ ...r, pct: r.total ? (Number(r.correct) / r.total) * 100 : 0 }))
    .sort((a, b) => a.pct - b.pct);
}

/** Weakest question types with at least `min` questions answered. */
export function weakestTypes(n = 3, min = 4) {
  return accuracyByType().filter((r) => r.total >= min).slice(0, n);
}

export function attemptsList(section?: Section, limit = 500) {
  const db = getDb();
  return db
    .select()
    .from(schema.attempts)
    .where(section ? eq(schema.attempts.section, section) : undefined)
    .orderBy(desc(schema.attempts.createdAt))
    .limit(limit)
    .all();
}

/** Next Cambridge book test per skill. Book tests saved before ids existed are matched by their title. */
export function camPicks(books: number[]): Partial<Record<CamSkill, CamPick>> {
  const used = usedContentIds();
  const rows = getDb()
    .select({ section: schema.attempts.section, title: schema.attempts.title, createdAt: schema.attempts.createdAt })
    .from(schema.attempts)
    .where(inArray(schema.attempts.section, ["listening", "reading"]))
    .all();
  for (const r of rows) {
    const id = camIdFromTitle(r.section, r.title);
    if (id && (used.get(id) ?? "") < r.createdAt) used.set(id, r.createdAt);
  }
  const out: Partial<Record<CamSkill, CamPick>> = {};
  for (const sk of CAM_SKILLS) {
    const p = nextCamTest(sk, books, used);
    if (p) out[sk] = p;
  }
  return out;
}
