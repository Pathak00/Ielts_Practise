import "server-only";
import { getPrisma, isAdmin } from "./db";
import { notFound } from "next/navigation";

/** Admin pages 404 for everyone else, so they don't reveal that they exist. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) notFound();
}

export interface AdminUserRow {
  id: number;
  email: string;
  joined: string;
  examDate: string;
  tests: number;
  lastActive: string | null;
}

/** Student accounts with a few headline facts (no study detail). */
export async function listStudents(): Promise<AdminUserRow[]> {
  const db = getPrisma();
  const users = await db.user.findMany({ where: { role: "student" }, orderBy: { id: "asc" }, select: { id: true, email: true, createdAt: true } });
  const ids = users.map((u) => u.id);
  const [tests, active, exams] = await Promise.all([
    db.attempt.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _count: { _all: true } }),
    db.activity.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _max: { date: true } }),
    db.setting.findMany({ where: { key: "examDate", userId: { in: ids } }, select: { userId: true, value: true } }),
  ]);
  const t = new Map(tests.map((x) => [x.userId, x._count._all]));
  const a = new Map(active.map((x) => [x.userId, x._max.date]));
  const e = new Map(exams.map((x) => [x.userId, JSON.parse(x.value) as string]));
  return users.map((u) => ({ id: u.id, email: u.email, joined: u.createdAt.slice(0, 10), examDate: e.get(u.id) ?? "", tests: t.get(u.id) ?? 0, lastActive: a.get(u.id) ?? null }));
}

export async function getStudent(id: number): Promise<AdminUserRow | null> {
  if (!Number.isInteger(id)) return null;
  return (await listStudents()).find((u) => u.id === id) ?? null;
}

/** Student accounts created in the last `days` days, newest first. */
export async function recentSignups(days = 30): Promise<{ id: number; email: string; createdAt: string }[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  return getPrisma().user.findMany({ where: { role: "student", createdAt: { gte: since } }, orderBy: { createdAt: "desc" }, select: { id: true, email: true, createdAt: true } });
}
