import { NextResponse } from "next/server";
import { finishSession, saveState } from "@/lib/coach/store";
import type { CoachState } from "@/lib/coach/session";

/** Save progress, or send a finished answer to the marking page. */
export async function POST(req: Request) {
  const b = (await req.json()) as { id: number; state?: CoachState; flush?: boolean; finish?: boolean };
  try {
    if (b.state) saveState(b.id, b.state, b.flush);
    if (b.finish) return NextResponse.json({ attemptId: finishSession(b.id) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 400 });
  }
}
