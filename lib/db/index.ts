import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { AsyncLocalStorage } from "node:async_hooks";
import { redirect } from "next/navigation";
import { PrismaClient } from "../generated/prisma/client";
import { currentUser } from "../auth";
import { userDir } from "./paths";

export { DATA_DIR, LEGACY_DB_PATH, userDir } from "./paths";
export { Prisma } from "../generated/prisma/client";

/** Connection settings from .env.local: DATABASE_URL, or PG_USER / PG_PASSWORD / PG_HOST / PG_PORT / PG_DATABASE. */
export function pgConfig() {
  const e = process.env;
  if (e.DATABASE_URL) return { connectionString: e.DATABASE_URL };
  if (!e.PG_USER || !e.PG_DATABASE) throw new Error("The database is not configured. Fill in PG_USER, PG_PASSWORD and PG_DATABASE in .env.local, then restart the app.");
  return { user: e.PG_USER, password: e.PG_PASSWORD ?? "", host: e.PG_HOST || "localhost", port: Number(e.PG_PORT || 5432), database: e.PG_DATABASE };
}

const g = globalThis as unknown as { __ieltsPrisma?: PrismaClient };

/**
 * The shared Prisma client (one per server process; reused across hot reloads in development).
 * A pool of 10 connections serves well over 100 users: a request holds one only for the few ms a query takes.
 * Study-data queries must also filter on userId: use userDb().
 */
export function getPrisma(): PrismaClient {
  return (g.__ieltsPrisma ??= new PrismaClient({ adapter: new PrismaPg({ ...pgConfig(), max: Number(process.env.PG_POOL_MAX ?? 10) }) }));
}

/** For scripts and tests (no request, no cookie): run fn as the given user. */
const asUser = new AsyncLocalStorage<number>();
export function runAsUser<T>(userId: number, fn: () => T): T {
  return asUser.run(userId, fn);
}

/**
 * The signed-in student's id. Sends the visitor to the login page when nobody is signed in,
 * and an admin to /admin: admins have no study data, so every practice page and API bounces them.
 */
export async function currentUserId(): Promise<number> {
  const forced = asUser.getStore();
  if (forced !== undefined) return forced;
  const u = await currentUser();
  if (!u) redirect("/login");
  if (u.role === "admin") redirect("/admin");
  return u.id;
}

/** The admin account whose settings hold app-wide options such as AI marking (the first admin). */
export async function adminUserId(): Promise<number | null> {
  const u = await getPrisma().user.findFirst({ where: { role: "admin" }, orderBy: { id: "asc" }, select: { id: true } });
  return u?.id ?? null;
}

/** Whether the signed-in account is an admin (never true for scripts running as a student). */
export async function isAdmin(): Promise<boolean> {
  if (asUser.getStore() !== undefined) return false;
  return (await currentUser())?.role === "admin";
}

/** Prisma plus the signed-in student's id. Every read and write of study data must use `uid`. */
export async function userDb(): Promise<{ db: PrismaClient; uid: number }> {
  return { db: getPrisma(), uid: await currentUserId() };
}

/** The signed-in user's folder for uploads (photos, recordings). */
export async function currentUserDir(): Promise<string> {
  return userDir(await currentUserId());
}
