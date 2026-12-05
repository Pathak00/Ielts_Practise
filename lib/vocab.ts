import "server-only";
import { and, asc, eq, isNull, lte, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getVocabBank } from "./content";
import { todayKTM } from "./time";
import { review } from "./srs";

export const NEW_PER_DAY = 15;
export const MAX_REVIEWS = 60;

let seededKey = "";
/** Copy bank items into the DB (idempotent; re-runs whenever the bank files change). New cards start with due = null. */
export function seedVocab() {
  const bank = getVocabBank();
  const key = `${bank.length}:${bank.at(-1)?.id ?? ""}`;
  if (seededKey === key) return;
  const db = getDb();
  const now = new Date().toISOString();
  db.$client.transaction(() => {
    for (const v of bank)
      db.insert(schema.vocab)
        .values({ id: v.id, word: v.word, meaning: v.meaning, collocations: v.collocations, example: v.example, topic: v.topic, origin: "bank", createdAt: now })
        .onConflictDoNothing()
        .run();
  })();
  seededKey = key;
}

function introducedToday(): number {
  const today = todayKTM();
  return getDb()
    .select({ n: sql<number>`count(*)` })
    .from(schema.vocab)
    .where(and(eq(schema.vocab.reps, 1), sql`substr(${schema.vocab.lastReviewed},1,10) = ${today}`))
    .get()!.n;
}

export function getQueue(topic?: string) {
  seedVocab();
  const db = getDb();
  const today = todayKTM();
  const topicCond = topic ? eq(schema.vocab.topic, topic) : undefined;
  const due = db
    .select()
    .from(schema.vocab)
    .where(and(lte(schema.vocab.due, today), topicCond))
    .orderBy(asc(schema.vocab.due))
    .limit(MAX_REVIEWS)
    .all();
  const newLimit = Math.max(0, NEW_PER_DAY - introducedToday());
  const fresh = newLimit
    ? db.select().from(schema.vocab).where(and(isNull(schema.vocab.due), topicCond)).orderBy(asc(schema.vocab.id)).limit(newLimit).all()
    : [];
  return [...due, ...fresh];
}

export function dueCount(): number {
  return getQueue().length;
}

export function reviewCard(id: string, quality: number) {
  seedVocab();
  const db = getDb();
  const card = db.select().from(schema.vocab).where(eq(schema.vocab.id, id)).get();
  if (!card) throw new Error("Card not found");
  const today = todayKTM();
  const next = review({ ef: card.ef, interval: card.interval, reps: card.reps }, quality, today);
  db.update(schema.vocab)
    .set({ ...next, lastReviewed: new Date().toISOString() })
    .where(eq(schema.vocab.id, id))
    .run();
  return next;
}

export function vocabStats() {
  seedVocab();
  const db = getDb();
  return db
    .select({
      topic: schema.vocab.topic,
      total: sql<number>`count(*)`,
      learned: sql<number>`sum(case when ${schema.vocab.reps} >= 2 then 1 else 0 end)`,
      started: sql<number>`sum(case when ${schema.vocab.due} is not null then 1 else 0 end)`,
    })
    .from(schema.vocab)
    .groupBy(schema.vocab.topic)
    .all();
}
