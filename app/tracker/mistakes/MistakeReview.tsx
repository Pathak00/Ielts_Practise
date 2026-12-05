"use client";
import { useState } from "react";
import { postJson } from "@/components/ui";

interface Item { id: number; section: string; typeLabel: string; myAnswer: string | null; correctAnswer: string | null; reason: string | null; note: string | null; source: string | null; reviewed: number }

export default function MistakeReview({ items }: { items: Item[] }) {
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [start] = useState(Date.now());
  if (!items.length) return <p className="muted">Nothing to review. 🎉</p>;
  if (i >= items.length) return <div className="card text-center"><div className="text-3xl">✅</div><p className="mt-2">Reviewed {items.length} mistakes.</p></div>;
  const m = items[i];
  return (
    <div className="card space-y-3">
      <div className="flex justify-between text-xs text-slate-500"><span className="capitalize">{m.section} · {m.typeLabel}</span><span>{i + 1}/{items.length} · reviewed {m.reviewed}×</span></div>
      <div className="text-xs text-slate-500">{m.source}</div>
      <div><div className="label">You wrote</div><div className="rounded bg-red-50 p-2 text-red-800">{m.myAnswer || "(blank)"}</div></div>
      {!shown ? (
        <button className="btn-primary w-full" onClick={() => setShown(true)}>What should it be? Think first, then reveal</button>
      ) : (
        <>
          <div><div className="label">Correct</div><div className="rounded bg-emerald-50 p-2 font-medium text-emerald-800">{m.correctAnswer}</div></div>
          {(m.reason || m.note) && <p className="text-sm text-slate-600">{m.reason && <b>{m.reason}: </b>}{m.note}</p>}
          <button
            className="btn-primary w-full"
            onClick={async () => {
              const last = i === items.length - 1;
              await postJson("/api/mistakes/review", { id: m.id, minutes: last ? (Date.now() - start) / 60000 : 0 });
              setShown(false);
              setI(i + 1);
            }}
          >
            Got it → next
          </button>
        </>
      )}
    </div>
  );
}
