import { NextResponse } from "next/server";
import { currentUserId, isAdmin, getPrisma } from "@/lib/db";
import { isResetScope, resetProgress, RESET_WORD } from "@/lib/reset";

/** Permanently reset results: a student resets their own; an admin resets a student's (userId required). */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { scope?: unknown; confirm?: unknown; userId?: unknown };
  if (!isResetScope(body.scope)) return NextResponse.json({ error: "Choose what to reset." }, { status: 400 });
  if (body.confirm !== RESET_WORD) return NextResponse.json({ error: `Type ${RESET_WORD} to confirm.` }, { status: 400 });
  let target: number;
  if (await isAdmin()) {
    if (typeof body.userId !== "number" || !Number.isInteger(body.userId)) return NextResponse.json({ error: "Choose a student." }, { status: 400 });
    const u = await getPrisma().user.findUnique({ where: { id: body.userId }, select: { role: true } });
    if (!u || u.role !== "student") return NextResponse.json({ error: "No such student account." }, { status: 404 });
    target = body.userId;
  } else {
    target = await currentUserId();
    if (body.userId !== undefined && body.userId !== target) return NextResponse.json({ error: "Only an admin can reset another account." }, { status: 403 });
  }
  return NextResponse.json({ ok: true, report: await resetProgress(target, body.scope) });
}
