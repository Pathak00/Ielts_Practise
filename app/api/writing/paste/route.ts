import { NextResponse } from "next/server";
import { WritingMarkPaste, extractJson } from "@/lib/marking-schemas";
import { applyWritingMark, saveFullRewrite } from "@/lib/writing";

/** Save a marking result pasted back from claude.ai (no-API flow). */
export async function POST(req: Request) {
  const { attemptId, idx, reply } = (await req.json()) as { attemptId: number; idx: number; reply: string };
  try {
    const parsed = WritingMarkPaste.safeParse(extractJson(reply));
    if (!parsed.success) return NextResponse.json({ error: "The JSON block doesn't match the expected shape: " + parsed.error.issues.slice(0, 3).map((i) => i.path.join(".") + " " + i.message).join("; ") }, { status: 400 });
    const { fullRewrite, ...mark } = parsed.data;
    await applyWritingMark(attemptId, idx, mark, "paste");
    // Optional extra: the whole answer at Band 8. The marks above are saved either way.
    if (fullRewrite?.rewrite.trim()) await saveFullRewrite(attemptId, idx, fullRewrite, "paste");
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
