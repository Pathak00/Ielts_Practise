import { NextResponse } from "next/server";
import { WritingMark, extractJson } from "@/lib/marking-schemas";
import { applyWritingMark } from "@/lib/writing";

/** Save a marking result pasted back from claude.ai (no-API flow). */
export async function POST(req: Request) {
  const { attemptId, idx, reply } = (await req.json()) as { attemptId: number; idx: number; reply: string };
  try {
    const parsed = WritingMark.safeParse(extractJson(reply));
    if (!parsed.success) return NextResponse.json({ error: "The JSON block doesn't match the expected shape: " + parsed.error.issues.slice(0, 3).map((i) => i.path.join(".") + " " + i.message).join("; ") }, { status: 400 });
    applyWritingMark(attemptId, idx, parsed.data, "paste");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
