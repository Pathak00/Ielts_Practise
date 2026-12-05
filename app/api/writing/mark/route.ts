import { NextResponse } from "next/server";
import { markWriting, NoApiKeyError } from "@/lib/anthropic";
import { applyWritingMark, getWritingAttempt, taskInfo } from "@/lib/writing";

export const maxDuration = 600;

export async function POST(req: Request) {
  const { attemptId, idx } = (await req.json()) as { attemptId: number; idx?: number };
  const { details } = getWritingAttempt(attemptId);
  const indexes = idx === undefined ? details.tasks.map((_, i) => i) : [idx];
  try {
    const marks = await Promise.all(
      indexes.map(async (i) => {
        const t = details.tasks[i];
        if (!t.answer.trim()) throw new Error(`Task ${t.task} has no answer text yet.`);
        return { i, mark: await markWriting(taskInfo(t.task, t.contentId), t.answer, details.mode === "hand") };
      }),
    );
    for (const { i, mark } of marks) applyWritingMark(attemptId, i, mark, "api");
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof NoApiKeyError) return NextResponse.json({ noApiKey: true, error: e.message }, { status: 400 });
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 500 });
  }
}
