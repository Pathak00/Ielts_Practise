import { NextResponse } from "next/server";
import { checkText, getSession } from "@/lib/coach/store";
import type { CoachState } from "@/lib/coach/session";
import { questionsOnly } from "@/lib/coach/suggest";

/**
 * Instant check of one sentence. Runs on this PC: no AI, no internet.
 * Replacements (`fixes`) are sent only when asked for ("Suggestions: On"); "Questions only" gets exactly what it always got.
 */
export async function POST(req: Request) {
  const b = (await req.json()) as { id: number; key: string; text: string; state: CoachState; fixes?: boolean };
  const s = getSession(b.id);
  if (!s) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  try {
    const found = checkText({ ...s, state: b.state }, b.key, b.text);
    return NextResponse.json({ findings: b.fixes ? found : questionsOnly(found) });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 400 });
  }
}
