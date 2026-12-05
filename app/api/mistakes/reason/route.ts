import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";

/** Tag the reason for a wrong answer (updates both question_results and the mistake log). */
export async function POST(req: Request) {
  const { attemptId, qNum, reason } = (await req.json()) as { attemptId: number; qNum: number; reason: string };
  const db = getDb();
  const qr = db.select().from(schema.questionResults).where(and(eq(schema.questionResults.attemptId, attemptId), eq(schema.questionResults.qNum, qNum))).get();
  if (!qr) return NextResponse.json({ error: "not found" }, { status: 404 });
  db.update(schema.questionResults).set({ reason }).where(eq(schema.questionResults.id, qr.id)).run();
  db.update(schema.mistakes)
    .set({ reason })
    .where(and(eq(schema.mistakes.attemptId, attemptId), eq(schema.mistakes.section, qr.section), eq(schema.mistakes.myAnswer, qr.myAnswer ?? ""), eq(schema.mistakes.correctAnswer, qr.correctAnswer ?? "")))
    .run();
  return NextResponse.json({ ok: true });
}
