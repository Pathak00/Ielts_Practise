import "server-only";
import { asc } from "drizzle-orm";
import { getDb, schema } from "./db";
import { getSettings } from "./settings";
import { latestBands, weakestTypes } from "./data";
import { formatBand } from "./scoring";
import { typeLabel } from "./official";
import { READING_TYPE_LABELS } from "./content-schemas";

/** The history block understood by the ielts-daily skill (see skills/ielts-daily/SKILL.md). */
export function skillHistoryBlock(): string {
  const used = new Map<string, string>();
  for (const r of getDb().select().from(schema.contentUsage).orderBy(asc(schema.contentUsage.usedAt)).all()) used.set(r.contentId, r.usedAt.slice(0, 10));
  const { bands } = latestBands();
  const scores = (["listening", "reading", "writing", "speaking"] as const)
    .filter((s) => bands[s])
    .map((s) => `${s[0].toUpperCase()} ${formatBand(bands[s]!.band)}${s === "writing" || s === "speaking" ? " (est)" : ""} ${bands[s]!.date.slice(0, 10)}`);
  const weak = weakestTypes(5).filter((w) => w.pct < 70).map((w) => `${typeLabel(w.section, w.qType, READING_TYPE_LABELS)} ${Math.round(w.pct)}%`);
  return [
    "<!-- ielts-history -->",
    `exam: ${getSettings().examDate}`,
    `used: ${[...used.entries()].map(([id, d]) => `${id} ${d}`).join(", ")}`,
    `last-scores: ${scores.join("; ")}`,
    `weak-types: ${weak.join("; ")}`,
    "<!-- /ielts-history -->",
  ].join("\n");
}
