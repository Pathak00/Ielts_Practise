import "server-only";
import { userDb, Prisma } from "./db";
import type { Attempt } from "./generated/prisma/client";
import { todayKTM, nowKTM, addDaysISO } from "./time";
import type { Section } from "./scoring";
import { overallBand, SECTIONS } from "./scoring";
import { CAM_SKILLS, camIdFromTitle, nextCamTest, type CamPick, type CamSkill } from "./cambridge-plan";

// Every query here is scoped to the signed-in user (uid from userDb()).

/** An attempt as the rest of the app sees it: details is a plain object. */
export type AttemptRow = Omit<Attempt, "details"> & { details: Record<string, unknown> | null };
export type AttemptInput = Omit<Prisma.AttemptUncheckedCreateInput, "userId" | "details" | "createdAt"> & { details?: Record<string, unknown> | null; createdAt?: string };

const row = (a: Attempt): AttemptRow => ({ ...a, details: (a.details as Record<string, unknown> | null) ?? null });
const jsonIn = (d: Record<string, unknown> | null | undefined) => (d === undefined ? undefined : d === null ? Prisma.JsonNull : (d as Prisma.InputJsonValue));

export function slotNow(): "day" | "night" {
  return nowKTM().hour < 17 ? "day" : "night";
}

export async function saveAttempt(a: AttemptInput): Promise<number> {
  const { db, uid } = await userDb();
  const created = await db.attempt.create({
    data: { ...a, userId: uid, details: jsonIn(a.details), createdAt: a.createdAt ?? new Date().toISOString() },
    select: { id: true },
  });
  if (a.durationSec && a.durationSec > 0) await logActivity(a.section, a.durationSec / 60);
  if (a.contentId) await markUsed(a.contentId, a.section);
  return created.id;
}

export async function updateAttempt(id: number, patch: Partial<AttemptInput>) {
  const { db, uid } = await userDb();
  await db.attempt.updateMany({ where: { id, userId: uid }, data: { ...patch, details: jsonIn(patch.details) } });
}

export async function getAttempt(id: number): Promise<AttemptRow | undefined> {
  const { db, uid } = await userDb();
  const a = await db.attempt.findFirst({ where: { id, userId: uid } });
  return a ? row(a) : undefined;
}

/** Listening/Reading results that can be replaced or removed by the user (mock parts stay with their mock). */
export const EDITABLE_SECTIONS = ["listening", "reading"] as const;

async function editableAttempt(id: number) {
  const a = await getAttempt(id);
  if (!a) throw new Error("That saved result no longer exists.");
  if (!(EDITABLE_SECTIONS as readonly string[]).includes(a.section)) throw new Error("Only Listening and Reading results can be changed here.");
  if (a.mockId) throw new Error("This result is part of a mock test, so it can't be changed on its own.");
  return a;
}

/** The latest saved (non-mock) result for the same book test, e.g. CAM19-T2-L. */
export async function findSavedAttempt(section: string, contentId: string): Promise<AttemptRow | undefined> {
  const { db, uid } = await userDb();
  const a = await db.attempt.findFirst({ where: { userId: uid, section, contentId, mockId: null }, orderBy: { createdAt: "desc" } });
  return a ? row(a) : undefined;
}

/** Overwrite a saved result in place: same id and date, new score and question results (old mistakes are replaced). */
export async function replaceAttemptResult(id: number, patch: Pick<AttemptInput, "raw" | "total" | "band" | "title" | "details"> & { durationSec?: number }) {
  const a = await editableAttempt(id);
  await updateAttempt(id, {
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
export async function deleteAttempt(id: number) {
  const a = await editableAttempt(id);
  const { db, uid } = await userDb();
  const t = Date.parse(a.createdAt);
  await db.$transaction([
    db.questionResult.deleteMany({ where: { userId: uid, attemptId: id } }),
    db.mistake.deleteMany({ where: { userId: uid, attemptId: id } }),
    ...(a.contentId
      ? [db.contentUsage.deleteMany({ where: { userId: uid, contentId: a.contentId, usedAt: { gte: new Date(t - 10_000).toISOString(), lte: new Date(t + 10_000).toISOString() } } })]
      : []),
    db.attempt.deleteMany({ where: { userId: uid, id } }),
  ]);
  return a;
}

export async function logActivity(section: string, minutes: number) {
  if (minutes <= 0) return;
  const { db, uid } = await userDb();
  await db.activity.create({ data: { userId: uid, date: todayKTM(), section, minutes: Math.round(minutes * 10) / 10, slot: slotNow(), createdAt: new Date().toISOString() } });
}

export async function markUsed(contentId: string, kind: string) {
  const { db, uid } = await userDb();
  await db.contentUsage.create({ data: { userId: uid, contentId, kind, usedAt: new Date().toISOString() } });
}

export async function usedContentIds(): Promise<Map<string, string>> {
  const { db, uid } = await userDb();
  const rows = await db.contentUsage.findMany({ where: { userId: uid }, orderBy: { usedAt: "asc" }, select: { contentId: true, usedAt: true } });
  return new Map(rows.map((r) => [r.contentId, r.usedAt]));
}

/** Pick the least-recently-used item (never-used first). */
export async function pickFresh<T extends { id: string }>(items: T[]): Promise<T | undefined> {
  if (!items.length) return undefined;
  const used = await usedContentIds();
  return [...items].sort((a, b) => (used.get(a.id) ?? "").localeCompare(used.get(b.id) ?? ""))[0];
}

export interface QResultInput {
  qType: string;
  qNum: number;
  correct: boolean;
  myAnswer?: string;
  correctAnswer?: string;
  reason?: string;
}

export async function saveQuestionResults(attemptId: number, section: Section, results: QResultInput[], source: string) {
  const { db, uid } = await userDb();
  const now = new Date().toISOString();
  await db.$transaction([
    db.questionResult.deleteMany({ where: { userId: uid, attemptId } }),
    db.mistake.deleteMany({ where: { userId: uid, attemptId, section } }),
    db.questionResult.createMany({ data: results.map((r) => ({ userId: uid, attemptId, section, ...r, createdAt: now })) }),
    db.mistake.createMany({
      data: results
        .filter((r) => !r.correct)
        .map((r) => ({ userId: uid, section, qType: r.qType, myAnswer: r.myAnswer ?? "", correctAnswer: r.correctAnswer ?? "", reason: r.reason ?? null, source, attemptId, createdAt: now })),
    }),
  ]);
}

export async function addMistakes(
  section: Section,
  items: { qType?: string; myAnswer?: string; correctAnswer?: string; reason?: string; note?: string }[],
  source: string,
  attemptId?: number,
) {
  if (!items.length) return;
  const { db, uid } = await userDb();
  const now = new Date().toISOString();
  await db.mistake.createMany({ data: items.map((m) => ({ userId: uid, section, ...m, source, attemptId, createdAt: now })) });
}

export async function addVocabUpgrades(items: { word: string; meaning: string; collocations: string[]; example: string }[], topic = "upgrade") {
  if (!items.length) return;
  const { db, uid } = await userDb();
  const now = new Date().toISOString();
  await db.vocabCard.createMany({
    data: items.map((v) => ({
      userId: uid,
      id: "U-" + v.word.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40),
      word: v.word,
      meaning: v.meaning,
      collocations: v.collocations,
      example: v.example,
      topic,
      origin: "upgrade",
      due: todayKTM(),
      createdAt: now,
    })),
    skipDuplicates: true,
  });
}

/** Latest band per section. L/R prefer score-predictive (official/mock) attempts. */
export async function latestBands() {
  const { db, uid } = await userDb();
  const out: Partial<Record<Section, { band: number; kind: string; date: string; approx: boolean }>> = {};
  for (const s of SECTIONS) {
    const kinds = s === "listening" || s === "reading" ? ["official", "mock", "test"] : ["official", "mock", "drill"];
    const r = await db.attempt.findFirst({ where: { userId: uid, section: s, kind: { in: kinds }, band: { not: null } }, orderBy: { createdAt: "desc" } });
    if (r && r.band !== null) out[s] = { band: r.band, kind: r.kind, date: r.createdAt, approx: r.approx };
  }
  const known = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v!.band])) as Partial<Record<Section, number>>;
  const predicted = SECTIONS.every((s) => known[s] !== undefined) ? overallBand(known as Record<Section, number>) : null;
  return { bands: out, known, predicted };
}

export async function streakInfo() {
  const { db, uid } = await userDb();
  const days = new Set((await db.activity.findMany({ where: { userId: uid }, distinct: ["date"], select: { date: true } })).map((r) => r.date));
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
  const sessions = (await db.activity.findMany({ where: { userId: uid, date: { gte: weekStart } }, distinct: ["date", "slot"], select: { date: true } })).length;
  return { streak, sessionsThisWeek: sessions, practisedToday: days.has(today) };
}

export async function accuracyByType(section?: Section) {
  const { db, uid } = await userDb();
  const where = { userId: uid, ...(section ? { section } : {}) };
  const [totals, rights] = await Promise.all([
    db.questionResult.groupBy({ by: ["section", "qType"], where: { ...where, userId: uid }, _count: { _all: true } }),
    db.questionResult.groupBy({ by: ["section", "qType"], where: { ...where, userId: uid, correct: true }, _count: { _all: true } }),
  ]);
  const right = new Map(rights.map((r) => [`${r.section}|${r.qType}`, r._count._all]));
  return totals
    .map((r) => {
      const total = r._count._all;
      const correct = right.get(`${r.section}|${r.qType}`) ?? 0;
      return { section: r.section, qType: r.qType, total, correct, pct: total ? (correct / total) * 100 : 0 };
    })
    .sort((a, b) => a.pct - b.pct);
}

/** Weakest question types with at least `min` questions answered. */
export async function weakestTypes(n = 3, min = 4) {
  return (await accuracyByType()).filter((r) => r.total >= min).slice(0, n);
}

export async function attemptsList(section?: Section, limit = 500): Promise<AttemptRow[]> {
  const { db, uid } = await userDb();
  return (await db.attempt.findMany({ where: { userId: uid, ...(section ? { section } : {}) }, orderBy: { createdAt: "desc" }, take: limit })).map(row);
}

/** Next Cambridge book test per skill. Book tests saved before ids existed are matched by their title. */
export async function camPicks(books: number[]): Promise<Partial<Record<CamSkill, CamPick>>> {
  const used = await usedContentIds();
  const { db, uid } = await userDb();
  const rows = await db.attempt.findMany({ where: { userId: uid, section: { in: ["listening", "reading"] } }, select: { section: true, title: true, createdAt: true } });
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
