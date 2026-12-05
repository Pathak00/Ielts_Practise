import { NextResponse } from "next/server";
import { markSpeaking, NoApiKeyError } from "@/lib/marker";
import { applySpeakingMark, getSpeakingAttempt, speakingInfo } from "@/lib/speaking";

export const maxDuration = 600;

export async function POST(req: Request) {
  const { attemptId } = (await req.json()) as { attemptId: number };
  try {
    const { details } = getSpeakingAttempt(attemptId);
    const { mark, tag } = await markSpeaking(speakingInfo(details));
    const band = applySpeakingMark(attemptId, mark, tag);
    return NextResponse.json({ band });
  } catch (e) {
    if (e instanceof NoApiKeyError) return NextResponse.json({ noApiKey: true, error: e.message }, { status: 400 });
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 500 });
  }
}
