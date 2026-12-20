import "server-only";
import { asc, eq, sql } from "drizzle-orm";
import { getDb, schema } from "./db";
import { todayKTM, addDaysISO } from "./time";
import type { WritingDetails } from "./writing";
import type { SpeakingDetails } from "./speaking";

/** Writing criterion bands per marked task, oldest first. */
export function writingCriteria(task: 1 | 2) {
  const rows = getDb().select().from(schema.attempts).where(eq(schema.attempts.section, "writing")).orderBy(asc(schema.attempts.createdAt)).all();
  const out: { date: string; ta: number; cc: number; lr: number; gra: number }[] = [];
  for (const r of rows) {
    if (r.kind === "coached") continue; // written with help in Think mode
    const d = r.details as unknown as WritingDetails | null;
    for (const t of d?.tasks ?? [])
      if (t.task === task && t.mark) {
        const c = t.mark.criteria;
        out.push({ date: r.createdAt.slice(0, 10), ta: c.ta.band, cc: c.cc.band, lr: c.lr.band, gra: c.gra.band });
      }
  }
  return out;
}

export function speakingCriteria() {
  const rows = getDb().select().from(schema.attempts).where(eq(schema.attempts.section, "speaking")).orderBy(asc(schema.attempts.createdAt)).all();
  const out: { date: string; fc: number; lr: number; gra: number; pron: number; wpm: number }[] = [];
  for (const r of rows) {
    const d = r.details as unknown as SpeakingDetails | null;
    if (d?.mark) {
      const c = d.mark.criteria;
      out.push({ date: r.createdAt.slice(0, 10), fc: c.fc.band, lr: c.lr.band, gra: c.gra.band, pron: c.pron.band, wpm: d.stats.wpm });
    }
  }
  return out;
}

/** Minutes studied: per day for the last `days` days, per section for 7/30 days, and day vs night. */
export function timeStats(days = 14) {
  const db = getDb();
  const today = todayKTM();
  const since30 = addDaysISO(today, -29);
  const rows = db
    .select({ date: schema.activity.date, section: schema.activity.section, slot: schema.activity.slot, minutes: sql<number>`sum(${schema.activity.minutes})` })
    .from(schema.activity)
    .where(sql`${schema.activity.date} >= ${since30}`)
    .groupBy(schema.activity.date, schema.activity.section, schema.activity.slot)
    .all();
  const dayList = Array.from({ length: days }, (_, i) => addDaysISO(today, i - days + 1));
  const perDay = dayList.map((d) => rows.filter((r) => r.date === d).reduce((a, r) => a + Number(r.minutes), 0));
  const since7 = addDaysISO(today, -6);
  const sections = [...new Set(rows.map((r) => r.section))].sort();
  const perSection = sections.map((s) => ({
    section: s,
    week: rows.filter((r) => r.section === s && r.date >= since7).reduce((a, r) => a + Number(r.minutes), 0),
    month: rows.filter((r) => r.section === s).reduce((a, r) => a + Number(r.minutes), 0),
  }));
  const slot = { day: 0, night: 0 };
  for (const r of rows) if (r.slot === "day" || r.slot === "night") slot[r.slot] += Number(r.minutes);
  return { dayList, perDay, perSection, slot };
}
