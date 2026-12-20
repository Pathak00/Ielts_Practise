import { NextResponse } from "next/server";
import { NoApiKeyError } from "@/lib/marker";
import { askCoach } from "@/lib/coach/ai";
import { findTask, getSession, visualText } from "@/lib/coach/store";

export const maxDuration = 600;

/** Deeper questions from the marking engine chosen in Settings. */
export async function POST(req: Request) {
  const b = (await req.json()) as { id: number; job: string; sentence: string; previous: string[]; plan: string[]; level: number };
  const s = getSession(b.id);
  if (!s) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  try {
    const { job, sentence, previous, plan, level } = b;
    return NextResponse.json(await askCoach({ task: s.task, promptText: findTask(s.contentId)!.prompt, visualDescription: visualText(s.contentId), job, sentence, previous, plan, level }));
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: e instanceof NoApiKeyError ? 400 : 500 });
  }
}
