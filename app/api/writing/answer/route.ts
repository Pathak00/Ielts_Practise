import { NextResponse } from "next/server";
import { getWritingAttempt } from "@/lib/writing";
import { updateAttempt } from "@/lib/data";

/** Save the (corrected) transcription / typed answer for one task. */
export async function POST(req: Request) {
  const { attemptId, idx, answer } = (await req.json()) as { attemptId: number; idx: number; answer: string };
  const { details } = await getWritingAttempt(attemptId);
  if (!details.tasks[idx]) return NextResponse.json({ error: "bad task index" }, { status: 400 });
  details.tasks[idx].answer = answer;
  await updateAttempt(attemptId, { details: details as unknown as Record<string, unknown> });
  return NextResponse.json({ ok: true });
}
