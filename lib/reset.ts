import "server-only";
import fs from "node:fs";
import path from "node:path";
import { getPrisma, userDir } from "./db";
import { SECTIONS, type Section } from "./scoring";
import { todayKTM } from "./time";

export type ResetScope = "all" | Section;
export const RESET_SCOPES: ResetScope[] = ["all", ...SECTIONS];
/** What the user must type to confirm. */
export const RESET_WORD = "RESET";

export function isResetScope(x: unknown): x is ResetScope {
  return typeof x === "string" && (RESET_SCOPES as string[]).includes(x);
}

export function scopeLabel(scope: ResetScope): string {
  return scope === "all" ? "all skills" : scope[0].toUpperCase() + scope.slice(1);
}

export interface ResetReport {
  attempts: number;
  mistakes: number;
  activity: number;
  mocks: number;
}

/**
 * Permanently delete one user's results for a skill, or for everything.
 * Keeps: the account, settings and vocabulary cards. "all" also restarts the 30-day plan from today.
 * Takes an explicit user id so the admin can reset someone else; callers check permission.
 */
export async function resetProgress(uid: number, scope: ResetScope): Promise<ResetReport> {
  const db = getPrisma();
  const sec = scope === "all" ? {} : { section: scope };
  const attempts = await db.attempt.findMany({ where: { userId: uid, ...sec }, select: { id: true } });
  const ids = attempts.map((a) => a.id);
  const report = await db.$transaction(async (tx) => {
    // question_results cascade from attempts; mistakes are deleted by section so un-linked ones go too
    const m = await tx.mistake.deleteMany({ where: { userId: uid, ...sec } });
    await tx.questionResult.deleteMany({ where: { userId: uid, ...sec } });
    const a = await tx.attempt.deleteMany({ where: { userId: uid, ...sec } });
    const act = await tx.activity.deleteMany({ where: { userId: uid, ...sec } });
    // so practice offers those questions again
    await tx.contentUsage.deleteMany({ where: { userId: uid, ...(scope === "all" ? {} : { kind: scope }) } });
    if (scope === "all" || scope === "writing") await tx.coachSession.deleteMany({ where: { userId: uid } });
    let mocks = 0;
    if (scope === "all") {
      mocks = (await tx.mock.deleteMany({ where: { userId: uid } })).count;
      const v = JSON.stringify(todayKTM());
      await tx.setting.upsert({ where: { userId_key: { userId: uid, key: "planStart" } }, create: { userId: uid, key: "planStart", value: v }, update: { value: v } });
    }
    return { attempts: a.count, mistakes: m.count, activity: act.count, mocks };
  });
  // uploaded photos and recordings belong to the deleted attempts
  const up = path.join(userDir(uid), "uploads");
  for (const id of ids) fs.rmSync(path.join(up, String(id)), { recursive: true, force: true });
  return report;
}
