import { NextResponse } from "next/server";
import { markReadingTest } from "@/lib/reading";
import { saveAttempt, saveQuestionResults } from "@/lib/data";
import { rawToBand } from "@/lib/scoring";
import { resultRows } from "@/lib/qsets";

/** Full 3-passage test: raw score scaled to /40, then the official conversion table. */
export async function POST(req: Request) {
  const b = (await req.json()) as { testId: string; answers: Record<string, string | string[]>; durationSec: number; mockId?: number };
  try {
    const { title, results } = markReadingTest(b.testId, b.answers);
    const correct = results.reduce((a, r) => a + r.marks, 0);
    const total = results.reduce((a, r) => a + r.maxMarks, 0);
    const pct = (correct / total) * 100;
    const band = rawToBand((correct / total) * 40);
    const id = await saveAttempt({
      section: "reading",
      kind: b.mockId ? "mock" : "test",
      source: "practice-test",
      title,
      contentId: b.testId,
      raw: correct,
      total,
      band,
      approx: true,
      details: { answers: b.answers, pct },
      durationSec: Math.round(b.durationSec),
      mockId: b.mockId,
    });
    await saveQuestionResults(id, "reading", resultRows(results), title);
    return NextResponse.json({ attemptId: id, correct, total, pct, band, results });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
