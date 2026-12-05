"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { postJson } from "@/components/ui";
import { speak } from "@/components/speech";

interface Card { id: string; word: string; meaning: string; collocations: string[]; example: string; topic: string; isNew: boolean }
const BTN = [
  { q: 1, label: "Again", cls: "bg-red-600" },
  { q: 3, label: "Hard", cls: "bg-amber-500" },
  { q: 4, label: "Good", cls: "bg-indigo-600" },
  { q: 5, label: "Easy", cls: "bg-emerald-600" },
];

export default function VocabReview({ cards }: { cards: Card[] }) {
  const [queue, setQueue] = useState(cards);
  const [shown, setShown] = useState(false);
  const [done, setDone] = useState(0);
  const [start] = useState(Date.now());
  const router = useRouter();
  const c = queue[0];

  if (!c)
    return (
      <div className="card text-center">
        <div className="text-3xl">🎉</div>
        <p className="mt-1">{done ? `Done — ${done} reviews.` : "Nothing due right now."} Come back tomorrow.</p>
        {done > 0 && <button className="btn-secondary mt-2" onClick={() => router.refresh()}>Refresh</button>}
      </div>
    );

  async function grade(q: number) {
    const last = queue.length === 1;
    await postJson("/api/vocab/review", { id: c.id, quality: q, sessionMinutes: last ? (Date.now() - start) / 60000 : undefined });
    setShown(false);
    setDone(done + 1);
    // "Again" puts the card back at the end of today's queue
    setQueue(q < 3 ? [...queue.slice(1), c] : queue.slice(1));
  }

  return (
    <div className="card mx-auto max-w-xl space-y-3">
      <div className="flex justify-between text-xs text-slate-500"><span>{c.topic}{c.isNew && <span className="tag-official ml-2">new</span>}</span><span>{queue.length} left</span></div>
      <div className="flex items-center justify-center gap-2 py-4">
        <div className="text-3xl font-bold">{c.word}</div>
        <button className="text-xl" title="Pronounce" onClick={() => speak(c.word, 0.9)}>🔊</button>
      </div>
      {!shown ? (
        <button className="btn-primary w-full" onClick={() => setShown(true)}>Show meaning</button>
      ) : (
        <>
          <div className="space-y-2 text-sm">
            <p>{c.meaning}</p>
            <p className="text-slate-600"><b>Collocations:</b> {c.collocations.join(" · ")}</p>
            <p className="rounded bg-slate-50 p-2 italic">{c.example}</p>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {BTN.map((b) => <button key={b.q} className={`btn text-white ${b.cls}`} onClick={() => grade(b.q)}>{b.label}</button>)}
          </div>
        </>
      )}
    </div>
  );
}
