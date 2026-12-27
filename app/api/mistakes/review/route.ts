import { NextResponse } from "next/server";
import { userDb } from "@/lib/db";
import { logActivity } from "@/lib/data";

/** Mark a mistake as reviewed (increments its review count). */
export async function POST(req: Request) {
  const { id, minutes } = (await req.json()) as { id: number; minutes?: number };
  const { db, uid } = await userDb();
  await db.mistake.updateMany({ where: { userId: uid, id }, data: { reviewed: { increment: 1 } } });
  if (minutes) await logActivity("review", minutes);
  return NextResponse.json({ ok: true });
}
