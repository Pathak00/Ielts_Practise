import { NextResponse } from "next/server";
import { saveAttempt, markUsed } from "@/lib/data";
import { speakingStats } from "@/lib/prompts";
import type { SpeakingDetails, SpeakingPartEntry } from "@/lib/speaking";

export async function POST(req: Request) {
  const b = (await req.json()) as { title: string; parts: SpeakingPartEntry[]; contentIds: string[]; mockId?: number };
  const all = b.parts.map((p) => p.transcript).join(" ");
  const dur = b.parts.reduce((a, p) => a + p.durationSec, 0);
  const st = speakingStats(all, dur);
  const details: SpeakingDetails = { parts: b.parts, stats: st };
  const id = await saveAttempt({
    section: "speaking",
    kind: b.mockId ? "mock" : "drill",
    title: b.title,
    contentId: b.contentIds.length === 1 ? b.contentIds[0] : undefined,
    details: details as unknown as Record<string, unknown>,
    durationSec: Math.round(dur),
    estimate: true,
    mockId: b.mockId,
  });
  if (b.contentIds.length > 1) for (const c of b.contentIds) await markUsed(c, "speaking");
  return NextResponse.json({ id });
}
