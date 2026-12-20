import { NextResponse } from "next/server";
import { getTask1, getTask2 } from "@/lib/content";
import { pickFresh } from "@/lib/data";
import { createSession } from "@/lib/coach/store";
import type { Level } from "@/lib/coach/plan";

/** Start a Think mode session, with a chosen question or the least recently used one. */
export async function POST(req: Request) {
  const p = new URL(req.url).searchParams;
  const lv = Number(p.get("level"));
  const level = (lv >= 1 && lv <= 4 ? lv : 1) as Level;
  const contentId = p.get("q") ?? (p.get("task") === "1" ? pickFresh(getTask1()) : pickFresh(getTask2()))!.id;
  try {
    // Relative on purpose: the server listens on 0.0.0.0, and req.url would send the browser there.
    return new Response(null, { status: 303, headers: { Location: `/writing/coach/${createSession(contentId, level)}` } });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message) }, { status: 400 });
  }
}
