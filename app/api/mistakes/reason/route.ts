import { NextResponse } from "next/server";
import { userDb } from "@/lib/db";

/** Tag the reason for a wrong answer (updates both question_results and the mistake log). */
export async function POST(req: Request) {
  const { attemptId, qNum, reason } = (await req.json()) as { attemptId: number; qNum: number; reason: string };
  const { db, uid } = await userDb();
  const qr = await db.questionResult.findFirst({ where: { userId: uid, attemptId, qNum } });
  if (!qr) return NextResponse.json({ error: "not found" }, { status: 404 });
  await db.$transaction([
    db.questionResult.updateMany({ where: { userId: uid, id: qr.id }, data: { reason } }),
    db.mistake.updateMany({
      where: { userId: uid, attemptId, section: qr.section, myAnswer: qr.myAnswer ?? "", correctAnswer: qr.correctAnswer ?? "" },
      data: { reason },
    }),
  ]);
  return NextResponse.json({ ok: true });
}
