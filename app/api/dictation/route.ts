import { NextResponse } from "next/server";
import { saveAttempt, addMistakes } from "@/lib/data";

export async function POST(req: Request) {
  const b = (await req.json()) as { items: { id: string; category: string; given: string; answer: string; correct: boolean }[]; durationSec: number };
  const correct = b.items.filter((i) => i.correct).length;
  const id = await saveAttempt({
    section: "listening",
    kind: "drill",
    source: "dictation",
    title: `Dictation drill (${b.items.length} items)`,
    raw: correct,
    total: b.items.length,
    band: null,
    approx: true,
    details: { items: b.items },
    durationSec: Math.round(b.durationSec),
  });
  await addMistakes(
    "listening",
    b.items.filter((i) => !i.correct).map((i) => ({ qType: `dictation: ${i.category}`, myAnswer: i.given, correctAnswer: i.answer, reason: "spelling" })),
    "Dictation drill",
    id,
  );
  return NextResponse.json({ id, correct });
}
