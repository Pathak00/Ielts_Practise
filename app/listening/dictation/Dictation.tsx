"use client";
import { useMemo, useRef, useState } from "react";
import type { DictationItem } from "@/lib/content-schemas";
import { speak } from "@/components/speech";
import { isCorrect } from "@/lib/answers";
import { postJson } from "@/components/ui";

const LABEL: Record<string, string> = { name: "Names", number: "Numbers", date: "Dates & times", address: "Addresses", spelling: "Spelled words", vocab: "Part 1 vocabulary" };

function shuffle<T>(a: T[]): T[] {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

export default function Dictation({ items, categories }: { items: DictationItem[]; categories: string[] }) {
  const [cat, setCat] = useState<string>("mixed");
  const [count, setCount] = useState(15);
  const [rate, setRate] = useState(0.9);
  const [set, setSet] = useState<DictationItem[] | null>(null);
  const [i, setI] = useState(0);
  const [given, setGiven] = useState("");
  const [log, setLog] = useState<{ id: string; category: string; given: string; answer: string; correct: boolean }[]>([]);
  const [checked, setChecked] = useState<boolean | null>(null);
  const [plays, setPlays] = useState(0);
  const start = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const pool = useMemo(() => (cat === "mixed" ? items : items.filter((x) => x.category === cat)), [cat, items]);

  const play = (it: DictationItem) => {
    setPlays((p) => p + 1);
    speak(it.say, rate);
    input.current?.focus();
  };

  if (!set)
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="h1">Dictation drill</h1>
        <p className="text-sm"><span className="tag-drill">Drill</span> Your browser&apos;s voice reads Part 1-style items. It&apos;s robotic and not exam-like — the point is spelling and number accuracy. Answers are marked strictly (spelling counts!).</p>
        <div className="card space-y-3">
          <div>
            <label className="label">Category</label>
            <div className="flex flex-wrap gap-1.5">
              {["mixed", ...categories].map((c) => (
                <button key={c} className={`tag ${cat === c ? "bg-indigo-600 text-white" : "bg-slate-100"}`} onClick={() => setCat(c)}>{c === "mixed" ? "Mixed" : LABEL[c]} ({c === "mixed" ? items.length : items.filter((x) => x.category === c).length})</button>
              ))}
            </div>
          </div>
          <div className="flex gap-4">
            <div><label className="label">Items</label><select className="input" value={count} onChange={(e) => setCount(Number(e.target.value))}>{[10, 15, 20, 30].map((n) => <option key={n}>{n}</option>)}</select></div>
            <div><label className="label">Speed</label><select className="input" value={rate} onChange={(e) => setRate(Number(e.target.value))}><option value={0.8}>Slow</option><option value={0.9}>Normal</option><option value={1.05}>Fast</option></select></div>
          </div>
          <button className="btn-primary" disabled={!pool.length} onClick={() => { const s = shuffle(pool).slice(0, count); setSet(s); setI(0); setLog([]); start.current = Date.now(); setTimeout(() => play(s[0]), 300); }}>▶ Start</button>
        </div>
      </div>
    );

  if (i >= set.length) {
    const correct = log.filter((l) => l.correct).length;
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <h1 className="h1">Dictation: {correct}/{log.length}</h1>
        <ul className="card divide-y divide-slate-100 p-0 text-sm">
          {log.map((l, k) => (
            <li key={k} className="flex justify-between gap-2 p-2">
              <span>{l.correct ? "✅" : "❌"} {l.given || "—"}</span>
              {!l.correct && <span className="text-emerald-700">{l.answer}</span>}
            </li>
          ))}
        </ul>
        <button className="btn-primary" onClick={() => setSet(null)}>Another round</button>
      </div>
    );
  }

  const it = set[i];
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex justify-between text-sm text-slate-500"><span>{LABEL[it.category]}</span><span>{i + 1}/{set.length}</span></div>
      <div className="card space-y-3 text-center">
        <button className="btn-secondary text-lg" onClick={() => play(it)}>🔊 Play {plays > 1 ? `(${plays})` : ""}</button>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (checked !== null) {
              const nl = log;
              setChecked(null);
              setGiven("");
              setPlays(0);
              if (i + 1 < set.length) {
                setI(i + 1);
                setTimeout(() => play(set[i + 1]), 250);
              } else {
                setI(i + 1);
                await postJson("/api/dictation", { items: nl, durationSec: (Date.now() - start.current) / 1000 });
              }
              return;
            }
            const ok = isCorrect(given, [it.answer, ...(it.acceptable ?? [])]);
            setChecked(ok);
            setLog([...log, { id: it.id, category: it.category, given, answer: it.answer, correct: ok }]);
          }}
          className="space-y-2"
        >
          <input ref={input} className="input text-center text-lg" value={given} onChange={(e) => setGiven(e.target.value)} disabled={checked !== null} autoComplete="off" autoCapitalize="off" spellCheck={false} autoFocus placeholder="Type what you hear" />
          {checked !== null && <div className={`rounded p-2 text-sm ${checked ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>{checked ? "Correct ✓" : <>Answer: <b>{it.answer}</b></>}</div>}
          <button className="btn-primary w-full">{checked === null ? "Check" : "Next →"}</button>
        </form>
      </div>
    </div>
  );
}
