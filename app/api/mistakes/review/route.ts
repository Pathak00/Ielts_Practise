import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { logActivity } from "@/lib/data";

/** Mark a mistake as reviewed (increments its review count). */
export async function POST(req: Request) {
  const { id, minutes } = (await req.json()) as { id: number; minutes?: number };
  getDb().update(schema.mistakes).set({ reviewed: sql`${schema.mistakes.reviewed} + 1` }).where(eq(schema.mistakes.id, id)).run();
  if (minutes) logActivity("review", minutes);
  return NextResponse.json({ ok: true });
}
