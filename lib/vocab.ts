import "server-only";
import { userDb } from "./db";
import { getVocabBank } from "./content";
import { todayKTM } from "./time";
import { review } from "./srs";

export const NEW_PER_DAY = 15;
export const MAX_REVIEWS = 60;

// Which users already have the current bank copied in (resets when the bank files change or the server restarts).
const seeded = new Map<number, string>();
/** Copy bank items into the user's cards (idempotent; re-runs whenever the bank files change). New cards start with due = null. */
export async function seedVocab() {
  const bank = getVocabBank();
  const key = `${bank.length}:${bank.at(-1)?.id ?? ""}`;
  const { db, uid } = await userDb();
  if (seeded.get(uid) === key) return;
  const now = new Date().toISOString();
  await db.vocabCard.createMany({
    data: bank.map((v) => ({ userId: uid, id: v.id, word: v.word, meaning: v.meaning, collocations: v.collocations, example: v.example, topic: v.topic, origin: "bank", createdAt: now })),
    skipDuplicates: true,
  });
  seeded.set(uid, key);
}

async function introducedToday(): Promise<number> {
  const { db, uid } = await userDb();
  return db.vocabCard.count({ where: { userId: uid, reps: 1, lastReviewed: { startsWith: todayKTM() } } });
}

export async function getQueue(topic?: string) {
  await seedVocab();
  const { db, uid } = await userDb();
  const where = { userId: uid, ...(topic ? { topic } : {}) };
  const due = await db.vocabCard.findMany({ where: { ...where, userId: uid, due: { lte: todayKTM() } }, orderBy: { due: "asc" }, take: MAX_REVIEWS });
  const newLimit = Math.max(0, NEW_PER_DAY - (await introducedToday()));
  const fresh = newLimit ? await db.vocabCard.findMany({ where: { ...where, userId: uid, due: null }, orderBy: { id: "asc" }, take: newLimit }) : [];
  return [...due, ...fresh].map((c) => ({ ...c, collocations: (c.collocations as string[] | null) ?? null }));
}

export async function dueCount(): Promise<number> {
  return (await getQueue()).length;
}

export async function reviewCard(id: string, quality: number) {
  await seedVocab();
  const { db, uid } = await userDb();
  const c = await db.vocabCard.findUnique({ where: { userId_id: { userId: uid, id } } });
  if (!c) throw new Error("Card not found");
  const next = review({ ef: c.ef, interval: c.interval, reps: c.reps }, quality, todayKTM());
  await db.vocabCard.update({ where: { userId_id: { userId: uid, id } }, data: { ...next, lastReviewed: new Date().toISOString() } });
  return next;
}

export async function vocabStats() {
  await seedVocab();
  const { db, uid } = await userDb();
  const [total, learned, started] = await Promise.all([
    db.vocabCard.groupBy({ by: ["topic"], where: { userId: uid }, _count: { _all: true } }),
    db.vocabCard.groupBy({ by: ["topic"], where: { userId: uid, reps: { gte: 2 } }, _count: { _all: true } }),
    db.vocabCard.groupBy({ by: ["topic"], where: { userId: uid, due: { not: null } }, _count: { _all: true } }),
  ]);
  const count = (rows: typeof total, t: string | null) => rows.find((r) => r.topic === t)?._count._all ?? 0;
  return total.map((r) => ({ topic: r.topic, total: r._count._all, learned: count(learned, r.topic), started: count(started, r.topic) }));
}
