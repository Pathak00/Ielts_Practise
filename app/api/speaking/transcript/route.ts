import { NextResponse } from "next/server";
import { getSpeakingAttempt } from "@/lib/speaking";
import { updateAttempt } from "@/lib/data";
import { speakingStats } from "@/lib/prompts";

/** Save corrected transcripts (fix recognition errors before marking). */
export async function POST(req: Request) {
  const { attemptId, transcripts } = (await req.json()) as { attemptId: number; transcripts: string[] };
  const { details } = await getSpeakingAttempt(attemptId);
  details.parts.forEach((p, i) => (p.transcript = transcripts[i] ?? p.transcript));
  details.stats = speakingStats(details.parts.map((p) => p.transcript).join(" "), details.parts.reduce((a, p) => a + p.durationSec, 0));
  await updateAttempt(attemptId, { details: details as unknown as Record<string, unknown> });
  return NextResponse.json({ stats: details.stats });
}
