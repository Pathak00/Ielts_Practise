import { NextResponse } from "next/server";
import { isAdmin, getPrisma } from "@/lib/db";
import { AuthError, createUser } from "@/lib/auth";
import { todayKTM } from "@/lib/time";

/** Admin: create a student account. The student signs in on the normal page and is asked for an exam date. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as { email?: unknown; password?: unknown };
  if (typeof b.email !== "string" || typeof b.password !== "string") return NextResponse.json({ error: "Enter an email and a password." }, { status: 400 });
  try {
    const u = await createUser(b.email, b.password);
    // the 30-day plan starts today, as for a self sign-up
    await getPrisma().setting.upsert({
      where: { userId_key: { userId: u.id, key: "planStart" } },
      create: { userId: u.id, key: "planStart", value: JSON.stringify(todayKTM()) },
      update: {},
    });
    return NextResponse.json({ ok: true, id: u.id, email: u.email });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message.replace(" Sign in instead.", "") }, { status: 400 });
    throw e;
  }
}
