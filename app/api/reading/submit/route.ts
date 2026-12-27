import { NextResponse } from "next/server";
import { markReading } from "@/lib/reading";
import { saveAttempt, saveQuestionResults } from "@/lib/data";
import { scaledBand } from "@/lib/scoring";

export async function POST(req: Request) {
  const b = (await req.json()) as { passageId: string; setIds: string[]; answers: Record<string, string | string[]>; durationSec: number; mockId?: number };
  try {
    const { passage, results } = markReading(b.passageId, b.setIds, b.answers);
    const correct = results.reduce((a, r) => a + r.marks, 0);
    const total = results.reduce((a, r) => a + r.maxMarks, 0);
    const sb = scaledBand(correct, total);
    const types = [...new Set(results.map((r) => r.type))];
    const id = await saveAttempt({
      section: "reading",
      kind: "drill", // drills are never score-predictive, even inside a mini mock
      source: "drill",
      title: `${passage.id} ${passage.title}${types.length === 1 ? ` · ${types[0]}` : ""}`,
      contentId: passage.id,
      raw: correct,
      total,
      band: sb.band,
      approx: true,
      details: { setIds: b.setIds, answers: b.answers, pct: sb.pct },
      durationSec: Math.round(b.durationSec),
      mockId: b.mockId,
    });
    // one row per mark (mcq_multi counts each letter)
    const rows = results.flatMap((r) =>
      Array.from({ length: r.maxMarks }, (_, i) => ({
        qType: r.type,
        qNum: r.n + i,
        correct: i < r.marks,
        myAnswer: r.given,
        correctAnswer: r.correct,
      })),
    );
    await saveQuestionResults(id, "reading", rows, `${passage.id} ${passage.title}`);
    return NextResponse.json({ attemptId: id, correct, total, pct: sb.pct, band: sb.band, results });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
  }
}
