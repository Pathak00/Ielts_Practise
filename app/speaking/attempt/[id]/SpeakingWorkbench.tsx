"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { SpeakingDetails } from "@/lib/speaking";
import { CopyButton, ErrorBox, postJson, Band } from "@/components/ui";

const NAMES = { fc: "Fluency & Coherence", lr: "Lexical Resource", gra: "Grammatical Range & Accuracy", pron: "Pronunciation" } as const;

export default function SpeakingWorkbench({ attemptId, details, apiKey, engine, promptTemplate }: { attemptId: number; details: SpeakingDetails; apiKey: boolean; engine: { label: string; wait: string; vision: boolean; note?: string }; promptTemplate: string }) {
  const router = useRouter();
  const [texts, setTexts] = useState(details.parts.map((p) => p.transcript));
  const [stats, setStats] = useState(details.stats);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [editing, setEditing] = useState(!details.mark);
  const mark = details.mark;

  async function save() {
    const r = await postJson<{ stats: SpeakingDetails["stats"] }>("/api/speaking/transcript", { attemptId, transcripts: texts });
    setStats(r.stats);
  }
  async function markApi() {
    setErr(null);
    setBusy(`Marking with ${engine.label}… (${engine.wait}). Keep this page open.`);
    try {
      await save();
      await postJson("/api/speaking/mark", { attemptId });
      setEditing(false);
      router.refresh();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  }
  async function savePaste() {
    setErr(null);
    try {
      await save();
      await postJson("/api/speaking/paste", { attemptId, reply });
      setEditing(false);
      router.refresh();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="card py-2"><div className="text-2xl font-bold">{stats.wpm}</div><div className="text-xs text-slate-500">words / min</div></div>
        <div className="card py-2"><div className="text-2xl font-bold">{stats.fillers}</div><div className="text-xs text-slate-500">fillers (um, like…)</div></div>
        <div className="card py-2"><div className="text-2xl font-bold">{stats.words}</div><div className="text-xs text-slate-500">words</div></div>
      </div>
      {stats.repeated.length > 0 && <p className="text-sm">🔁 Repeated words: {stats.repeated.map((r) => `${r.word} ×${r.count}`).join(", ")}</p>}

      {details.parts.map((p, i) => (
        <section key={i} className="card space-y-2">
          <h2 className="h2">Part {p.part} · {p.title} <span className="text-xs font-normal text-slate-500">{Math.round(p.durationSec)} s</span></h2>
          {p.audio && <audio controls src={`/api/uploads/${p.audio}`} className="w-full" />}
          <details className="text-sm text-slate-600"><summary className="cursor-pointer">Questions</summary><ul className="ml-5 list-disc">{p.questions.map((q) => <li key={q}>{q}</li>)}</ul></details>
          {editing ? (
            <textarea className="input min-h-32 text-sm" value={texts[i]} onChange={(e) => setTexts(texts.map((t, j) => (j === i ? e.target.value : t)))} onBlur={save} placeholder="Transcript (fix obvious recognition errors only)…" />
          ) : (
            <p className="whitespace-pre-line text-sm">{texts[i]}</p>
          )}
        </section>
      ))}

      {mark && !editing ? (
        <section className="card space-y-3">
          <div className="flex items-center justify-between"><h2 className="h2">Marking <span className="tag-estimate">estimate</span></h2><button className="btn-secondary" onClick={() => setEditing(true)}>Edit / re-mark</button></div>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(NAMES) as (keyof typeof NAMES)[]).map((k) => (
              <div key={k} className={`flex gap-3 rounded-lg border p-3 ${k === "pron" ? "border-dashed border-amber-300" : "border-slate-200"}`}>
                <Band value={mark.criteria[k].band} size="sm" />
                <div className="text-sm"><div className="font-semibold">{NAMES[k]}{k === "pron" && <span className="ml-1 text-xs text-amber-700">(not reliably assessable from text)</span>}</div><div className="text-slate-600">{mark.criteria[k].reason}</div></div>
              </div>
            ))}
          </div>
          <div className="rounded-lg border-l-4 border-indigo-500 bg-indigo-50 p-3 text-sm"><b>Focus:</b> {mark.overallComment}</div>
          <p className="text-xs text-amber-800">🗣️ {mark.pronunciationNote}</p>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="mb-1 font-semibold">Grammar errors</h3>
              <ul className="space-y-1 text-sm">{mark.grammarErrors.map((e, i) => <li key={i}><span className="text-red-700 line-through">{e.original}</span> → <span className="text-emerald-700">{e.correction}</span></li>)}</ul>
            </div>
            <div>
              <h3 className="mb-1 font-semibold">Better phrases</h3>
              <ul className="space-y-1 text-sm">{mark.betterPhrases.map((e, i) => <li key={i}>“{e.original}” → <b>{e.better}</b></li>)}</ul>
            </div>
          </div>
          <div>
            <h3 className="mb-1 font-semibold">Vocabulary upgrades <span className="text-xs font-normal text-slate-500">(added to your deck)</span></h3>
            <ul className="grid gap-2 sm:grid-cols-3">{mark.vocabUpgrades.map((v) => <li key={v.word} className="rounded border border-slate-200 p-2 text-sm"><b>{v.word}</b> <span className="text-xs text-slate-500">for “{v.replaces}”</span><div className="text-xs italic">{v.example}</div></li>)}</ul>
          </div>
        </section>
      ) : (
        <section className="card space-y-3">
          {busy && <div className="animate-pulse rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">⏳ {busy}</div>}
          <ErrorBox error={err} />
          <div className="flex flex-wrap gap-2">
            {apiKey && <button className="btn-primary" disabled={!!busy} onClick={markApi}>✨ Mark with {engine.label}</button>}
            <CopyButton text={() => texts.reduce((t, x, i) => t.replace(`{{T${i}}}`, x || "[no speech recorded]"), promptTemplate)} className={apiKey ? "btn-secondary" : "btn-primary"} />
          </div>
          <details open={!apiKey} className="rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer text-sm font-medium">Paste Claude&apos;s reply to save the marks</summary>
            <textarea className="input mt-2 min-h-32 font-mono text-xs" value={reply} onChange={(e) => setReply(e.target.value)} />
            <button className="btn-primary mt-2" disabled={!reply.trim()} onClick={savePaste}>Save pasted marks</button>
          </details>
        </section>
      )}
    </div>
  );
}
