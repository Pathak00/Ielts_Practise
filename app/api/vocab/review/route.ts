import { NextResponse } from "next/server";
import { reviewCard } from "@/lib/vocab";
import { logActivity } from "@/lib/data";

export async function POST(req: Request) {
  const { id, quality, sessionMinutes } = (await req.json()) as { id?: string; quality?: number; sessionMinutes?: number };
  if (sessionMinutes) await logActivity("vocab", sessionMinutes);
  if (!id || quality === undefined) return NextResponse.json({ ok: true });
  try {
    return NextResponse.json(await reviewCard(id, quality));
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 404 });
  }
}
