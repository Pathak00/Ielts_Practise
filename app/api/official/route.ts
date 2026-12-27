import { NextResponse } from "next/server";
import { saveAttempt, saveQuestionResults, findSavedAttempt, replaceAttemptResult } from "@/lib/data";
import { rawToBand } from "@/lib/scoring";
import { isCorrect } from "@/lib/answers";

interface Row { n: number; my: string; key: string; type: string; reason?: string }

export async function POST(req: Request) {
  const b = (await req.json()) as {
    section: "listening" | "reading";
    source: string;
    test: string;
    mode: "raw" | "answers";
    raw?: number;
    rows?: Row[];
    durationSec?: number;
    kind?: "official" | "mock";
    mockId?: number;
    notes?: string;
    /** Cambridge book test id (CAM19-T2-L), so the daily plan knows it is done. */
    contentId?: string;
    /** Overwrite this saved result instead of adding a new one (e.g. after fixing a missing answer key). */
    replaceId?: number;
    /** "ask": if this book test was saved before, don't save; reply 409 with the earlier result so the user can choose. */
    onDuplicate?: "ask" | "new";
  };
  if (b.section !== "listening" && b.section !== "reading") return NextResponse.json({ error: "section must be listening or reading" }, { status: 400 });
  let raw: number;
  let results: { qType: string; qNum: number; correct: boolean; myAnswer: string; correctAnswer: string; reason?: string }[] = [];
  if (b.mode === "answers") {
    const rows = (b.rows ?? []).filter((r) => r.key.trim());
    if (rows.length === 0) return NextResponse.json({ error: "Enter the answer key" }, { status: 400 });
    results = rows.map((r) => {
      const correct = isCorrect(r.my, [r.key]);
      return { qType: r.type || "unknown", qNum: r.n, correct, myAnswer: r.my, correctAnswer: r.key, reason: correct ? undefined : r.reason || undefined };
    });
    raw = results.filter((r) => r.correct).length;
  } else {
    raw = Math.max(0, Math.min(40, Math.round(b.raw ?? 0)));
  }
  const contentId = /^CAM\d+-T[1-4]-[LR]$/.test(b.contentId ?? "") ? b.contentId : undefined;
  const title = `${b.source} — ${b.test}`;
  const keysEntered = b.mode === "answers" ? results.length : 40;

  if (b.replaceId) {
    try {
      await replaceAttemptResult(b.replaceId, { raw, total: 40, band: rawToBand(raw), title, details: { mode: b.mode, notes: b.notes ?? null, keysEntered }, durationSec: b.durationSec });
    } catch (e) {
      return NextResponse.json({ error: String((e as Error).message ?? e) }, { status: 400 });
    }
    await saveQuestionResults(b.replaceId, b.section, results, title); // clears the old rows and mistakes first
    return NextResponse.json({ id: b.replaceId, raw, band: rawToBand(raw), results, replaced: true });
  }

  if (b.onDuplicate === "ask" && contentId && !b.mockId) {
    const prev = await findSavedAttempt(b.section, contentId);
    if (prev)
      return NextResponse.json(
        { duplicate: { id: prev.id, raw: prev.raw, band: prev.band, createdAt: prev.createdAt, title: prev.title } },
        { status: 409 },
      );
  }

  const id = await saveAttempt({
    section: b.section,
    kind: b.kind ?? "official",
    source: b.source,
    title,
    raw,
    total: 40,
    band: rawToBand(raw),
    approx: false,
    details: { mode: b.mode, notes: b.notes ?? null, keysEntered },
    durationSec: b.durationSec ?? (b.section === "listening" ? 40 * 60 : 60 * 60),
    mockId: b.mockId,
    contentId,
  });
  if (results.length) await saveQuestionResults(id, b.section, results, title);
  return NextResponse.json({ id, raw, band: rawToBand(raw), results });
}
