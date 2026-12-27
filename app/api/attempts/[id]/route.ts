import { NextResponse } from "next/server";
import { deleteAttempt } from "@/lib/data";

/** Undo a saved Listening/Reading result. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    const a = await deleteAttempt(Number(id));
    return NextResponse.json({ ok: true, deleted: { id: a.id, title: a.title, raw: a.raw } });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
