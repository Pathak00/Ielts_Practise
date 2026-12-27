import "server-only";
import { userDb } from "./db";
import { getSettings } from "./settings";
import { latestBands, weakestTypes } from "./data";
import { formatBand } from "./scoring";
import { typeLabel } from "./official";
import { READING_TYPE_LABELS } from "./content-schemas";

/** The history block understood by the ielts-daily skill (see skills/ielts-daily/SKILL.md). */
export async function skillHistoryBlock(): Promise<string> {
  const used = new Map<string, string>();
  const { db, uid } = await userDb();
  for (const r of await db.contentUsage.findMany({ where: { userId: uid }, orderBy: { usedAt: "asc" } })) used.set(r.contentId, r.usedAt.slice(0, 10));
  const { bands } = await latestBands();
  const scores = (["listening", "reading", "writing", "speaking"] as const)
    .filter((s) => bands[s])
    .map((s) => `${s[0].toUpperCase()} ${formatBand(bands[s]!.band)}${s === "writing" || s === "speaking" ? " (est)" : ""} ${bands[s]!.date.slice(0, 10)}`);
  const weak = (await weakestTypes(5)).filter((w) => w.pct < 70).map((w) => `${typeLabel(w.section, w.qType, READING_TYPE_LABELS)} ${Math.round(w.pct)}%`);
  return [
    "<!-- ielts-history -->",
    `exam: ${(await getSettings()).examDate || "not booked"}`,
    `used: ${[...used.entries()].map(([id, d]) => `${id} ${d}`).join(", ")}`,
    `last-scores: ${scores.join("; ")}`,
    `weak-types: ${weak.join("; ")}`,
    "<!-- /ielts-history -->",
  ].join("\n");
}
