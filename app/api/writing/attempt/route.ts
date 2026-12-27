import { NextResponse } from "next/server";
import { saveAttempt, markUsed } from "@/lib/data";
import type { WritingDetails } from "@/lib/writing";

export async function POST(req: Request) {
  const body = (await req.json()) as {
    mode: "hand" | "typed";
    tasks: { task: 1 | 2; contentId: string; answer?: string; promptText?: string; visualDescription?: string }[];
    /** Title for a Cambridge book attempt, e.g. "Cambridge IELTS 19, Test 2: Writing". */
    title?: string;
    durationSec: number;
    kind?: "drill" | "mock";
    mockId?: number;
  };
  const details: WritingDetails = { mode: body.mode, tasks: body.tasks.map((t) => ({ ...t, answer: t.answer ?? "" })) };
  const id = await saveAttempt({
    section: "writing",
    kind: body.kind ?? "drill",
    title: body.title?.slice(0, 120) || body.tasks.map((t) => t.contentId).join(" + "),
    contentId: body.tasks.length === 1 ? body.tasks[0].contentId : undefined,
    source: body.mode === "hand" ? "handwritten" : "typed",
    details: details as unknown as Record<string, unknown>,
    durationSec: Math.round(body.durationSec),
    estimate: true,
    mockId: body.mockId,
  });
  if (body.tasks.length > 1) for (const t of body.tasks) await markUsed(t.contentId, "writing");
  return NextResponse.json({ id });
}
