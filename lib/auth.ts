import "server-only";
import crypto from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { getPrisma } from "./db";
import { importLegacyData } from "./legacy-import";

// Accounts: anyone can create one with an email and a password (no approval step).
// The users and sessions tables sit in the same PostgreSQL database (via Prisma) as the study data.

export const SESSION_COOKIE = "ielts_session";
const SESSION_DAYS = 30;

export interface User {
  id: number;
  /** An email for students; a plain username (e.g. "admin") for admin accounts. */
  email: string;
  role: "student" | "admin";
  createdAt: string;
}

/* ---------- passwords ---------- */

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

function scrypt(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((ok, fail) =>
    crypto.scrypt(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p }, (e, key) => (e ? fail(e) : ok(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16);
  return `scrypt$${salt.toString("base64")}$${(await scrypt(password, salt)).toString("base64")}`;
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const [alg, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const want = Buffer.from(hash, "base64");
  const got = await scrypt(password, Buffer.from(salt, "base64"));
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

/* ---------- validation ---------- */

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailProblem(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? null : "Enter a valid email address.";
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Use at least 8 characters for your password.";
  if (password.length > 200) return "That password is too long.";
  return null;
}

/* ---------- users ---------- */

export class AuthError extends Error {}

const toUser = (r: { id: number; email: string; role: string; createdAt: string }): User => ({ id: r.id, email: r.email, role: r.role === "admin" ? "admin" : "student", createdAt: r.createdAt });

/** Creates an account. The very first account receives the data saved before accounts existed (data/ielts.db). */
export async function createUser(emailRaw: string, password: string): Promise<User> {
  const email = normaliseEmail(emailRaw);
  const problem = emailProblem(email) ?? passwordProblem(password);
  if (problem) throw new AuthError(problem);
  const passHash = await hashPassword(password);
  const db = getPrisma();
  const { row, first } = await db.$transaction(async (tx) => {
    // serialise sign-ups so exactly one account can be "first"
    await tx.$executeRaw`LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE`;
    if (await tx.user.findUnique({ where: { email }, select: { id: true } })) throw new AuthError("An account with this email already exists. Sign in instead.");
    const first = (await tx.user.count()) === 0;
    const row = await tx.user.create({ data: { email, passHash, createdAt: new Date().toISOString() } });
    return { row, first };
  });
  if (first) await importLegacyData(row.id);
  return toUser(row);
}

/** Creates an admin account: signs in with a plain username, manages students, never practises. */
export async function createAdmin(usernameRaw: string, password: string): Promise<User> {
  const username = normaliseEmail(usernameRaw);
  if (!/^[a-z0-9][a-z0-9._-]{2,30}$/.test(username) && emailProblem(username)) throw new AuthError("Use a username of 3+ letters or digits, or an email.");
  const problem = passwordProblem(password);
  if (problem) throw new AuthError(problem);
  const db = getPrisma();
  if (await db.user.findUnique({ where: { email: username }, select: { id: true } })) throw new AuthError(`"${username}" already exists.`);
  return toUser(await db.user.create({ data: { email: username, passHash: await hashPassword(password), role: "admin", createdAt: new Date().toISOString() } }));
}

/** Admin: set a student's new password and sign them out everywhere. */
export async function setPassword(userId: number, password: string): Promise<void> {
  const problem = passwordProblem(password);
  if (problem) throw new AuthError(problem);
  const db = getPrisma();
  await db.$transaction([db.user.update({ where: { id: userId }, data: { passHash: await hashPassword(password) } }), db.session.deleteMany({ where: { userId } })]);
}

/** Admin: change a student's sign-in email. */
export async function setEmail(userId: number, emailRaw: string): Promise<string> {
  const email = normaliseEmail(emailRaw);
  const problem = emailProblem(email);
  if (problem) throw new AuthError(problem);
  const db = getPrisma();
  const other = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (other && other.id !== userId) throw new AuthError("Another account already uses this email.");
  await db.user.update({ where: { id: userId }, data: { email } });
  return email;
}

// Slow down password guessing: after 10 wrong passwords for an email, refuse it for 15 minutes.
const failures = new Map<string, { n: number; until: number }>();
const DUMMY_HASH = "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");

export async function verifyLogin(emailRaw: string, password: string): Promise<User> {
  const email = normaliseEmail(emailRaw);
  const f = failures.get(email);
  if (f && f.n >= 10 && f.until > Date.now()) throw new AuthError("Too many wrong passwords. Try again in 15 minutes.");
  const row = await getPrisma().user.findUnique({ where: { email } });
  const ok = await checkPassword(password, row?.passHash ?? DUMMY_HASH); // same work whether or not the email exists
  if (!row || !ok) {
    const n = (f && f.until > Date.now() ? f.n : 0) + 1;
    failures.set(email, { n, until: Date.now() + 15 * 60_000 });
    throw new AuthError("Wrong email or password.");
  }
  failures.delete(email);
  return toUser(row);
}

/* ---------- sessions ---------- */

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex");

/** Starts a session and sets the cookie. Call from a Server Action or Route Handler. */
export async function startSession(userId: number, secure: boolean) {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 86_400_000);
  const db = getPrisma();
  await db.session.deleteMany({ where: { expiresAt: { lt: now.toISOString() } } });
  await db.session.create({ data: { tokenHash: sha256(token), userId, expiresAt: expires.toISOString(), createdAt: now.toISOString() } });
  (await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, sameSite: "lax", secure, path: "/", expires });
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) await getPrisma().session.deleteMany({ where: { tokenHash: sha256(token) } });
  store.delete(SESSION_COOKIE);
}

export async function userForToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const r = await getPrisma().session.findFirst({
    where: { tokenHash: sha256(token), expiresAt: { gt: new Date().toISOString() } },
    select: { user: { select: { id: true, email: true, role: true, createdAt: true } } },
  });
  return r ? toUser(r.user) : null;
}

/** The signed-in user for this request, or null. Looked up once per request. */
export const currentUser = cache(async (): Promise<User | null> => userForToken((await cookies()).get(SESSION_COOKIE)?.value));
