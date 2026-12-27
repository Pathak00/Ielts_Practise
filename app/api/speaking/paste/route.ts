import { NextResponse } from "next/server";
import { SpeakingMark, extractJson } from "@/lib/marking-schemas";
import { applySpeakingMark } from "@/lib/speaking";

export async function POST(req: Request) {
  const { attemptId, reply } = (await req.json()) as { attemptId: number; reply: string };
  try {
    const parsed = SpeakingMark.safeParse(extractJson(reply));
    if (!parsed.success) return NextResponse.json({ error: "The JSON block doesn't match the expected shape: " + parsed.error.issues.slice(0, 3).map((i) => i.path.join(".") + " " + i.message).join("; ") }, { status: 400 });
    const band = await applySpeakingMark(attemptId, parsed.data, "paste");
    return NextResponse.json({ band });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
