import { NextResponse } from "next/server";
import { markListening } from "@/lib/listening";
import { saveAttempt, saveQuestionResults } from "@/lib/data";
import { rawToBand, scaledBand } from "@/lib/scoring";
import { resultRows } from "@/lib/qsets";

export async function POST(req: Request) {
  const b = (await req.json()) as { testId: string; parts: number[]; answers: Record<string, string | string[]>; durationSec: number; mockId?: number };
  try {
    const { test, results } = markListening(b.testId, b.parts, b.answers);
    const correct = results.reduce((a, r) => a + r.marks, 0);
    const total = results.reduce((a, r) => a + r.maxMarks, 0);
    const full = b.parts.length === 4;
    const band = full ? rawToBand(correct) : scaledBand(correct, total).band;
    const title = `${test.title}${full ? "" : ` · Part ${b.parts.join(", ")}`}`;
    const id = await saveAttempt({
      section: "listening",
      kind: b.mockId ? "mock" : full ? "test" : "drill",
      source: "practice-test",
      title,
      contentId: full ? test.id : `${test.id}-P${b.parts.join("")}`,
      raw: correct,
      total,
      band,
      approx: true,
      details: { parts: b.parts, answers: b.answers },
      durationSec: Math.round(b.durationSec),
      mockId: b.mockId,
    });
    await saveQuestionResults(id, "listening", resultRows(results), title);
    return NextResponse.json({ attemptId: id, correct, total, pct: (correct / total) * 100, band, results });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
