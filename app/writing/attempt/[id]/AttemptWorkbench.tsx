"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { WritingTaskEntry } from "@/lib/writing";
import { CopyButton, ErrorBox, postJson } from "@/components/ui";
import { countWords } from "@/lib/prompts";
import MarkView from "@/components/WritingMarkView";

type TaskView = WritingTaskEntry & { promptText: string; copyPromptTemplate: string; copyPromptPhotos: string; model?: string; overview?: string };

/** Downscale a phone photo to ≤2000px JPEG so uploads stay small and within API image limits. */
async function downscale(file: File, max = 2000): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res) => canvas.toBlob((b) => res(b!), "image/jpeg", 0.85));
}

export type EngineView = { label: string; wait: string; vision: boolean; note?: string };

export default function AttemptWorkbench({ attemptId, mode, tasks, apiKey, engine }: { attemptId: number; mode: "hand" | "typed"; tasks: TaskView[]; apiKey: boolean; engine: EngineView }) {
  return (
    <div className="space-y-6">
      {tasks.map((t, i) => (
        <TaskPanel key={i} idx={i} attemptId={attemptId} mode={mode} t={t} apiKey={apiKey} engine={engine} />
      ))}
    </div>
  );
}

function TaskPanel({ idx, attemptId, mode, t, apiKey, engine }: { idx: number; attemptId: number; mode: "hand" | "typed"; t: TaskView; apiKey: boolean; engine: EngineView }) {
  const router = useRouter();
  const [answer, setAnswer] = useState(t.answer);
  const [photos, setPhotos] = useState<string[]>(t.photos ?? []);
  const [legibility, setLegibility] = useState(t.legibilityNotes ?? "");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [reply, setReply] = useState("");
  const [editing, setEditing] = useState(!t.mark);
  const min = t.task === 1 ? 150 : 250;
  const wc = countWords(answer);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setErr(null);
    setBusy(apiKey && engine.vision ? `Uploading and reading your handwriting with ${engine.label}… (${engine.wait})` : "Uploading…");
    try {
      const fd = new FormData();
      fd.set("attemptId", String(attemptId));
      fd.set("idx", String(idx));
      for (const f of Array.from(files).slice(0, 3)) fd.append("photos", await downscale(f), f.name.replace(/\.\w+$/, "") + ".jpg");
      const res = await fetch("/api/writing/transcribe", { method: "POST", body: fd });
      const data = await res.json();
      if (data.photos) setPhotos(data.photos);
      if (!res.ok) throw new Error(data.error || "Upload failed");
      if (data.transcription !== undefined) {
        setAnswer(data.transcription);
        setLegibility(data.legibilityNotes ?? "");
      }
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    await postJson("/api/writing/answer", { attemptId, idx, answer });
  }

  async function mark() {
    setErr(null);
    setBusy(`Marking with ${engine.label}… (${engine.wait}). Keep this page open.`);
    try {
      await save();
      await postJson("/api/writing/mark", { attemptId, idx });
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
      await postJson("/api/writing/paste", { attemptId, idx, reply });
      setEditing(false);
      setReply("");
      router.refresh();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    }
  }

  return (
    <section className="card space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2">Task {t.task} · {t.contentId}</h2>
        {t.mark && !editing && <button className="btn-secondary" onClick={() => setEditing(true)}>Edit answer / re-mark</button>}
      </div>
      <details className="rounded-lg bg-slate-50 p-2 text-sm">
        <summary className="cursor-pointer font-medium">Task prompt</summary>
        <p className="mt-2 whitespace-pre-line">{t.promptText}</p>
      </details>

      {t.mark && !editing ? (
        <MarkView task={t.task} mark={t.mark} taskBand={t.taskBand!} answer={t.answer} legibility={t.legibilityNotes} markedBy={t.markedBy} model={t.model} overview={t.overview} />
      ) : (
        <>
          {mode === "hand" && (
            <div className="space-y-2 rounded-lg border border-dashed border-slate-300 p-3">
              <div className="text-sm font-medium">📷 Photos of your answer sheet (1–3, in page order)</div>
              <input type="file" accept="image/*" multiple capture="environment" className="text-sm" onChange={(e) => upload(e.target.files)} disabled={!!busy} />
              {photos.length > 0 && (
                <div className="flex gap-2 overflow-x-auto">
                  {photos.map((p) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <a key={p} href={`/api/uploads/${p}`} target="_blank"><img src={`/api/uploads/${p}`} alt="" className="h-28 rounded border" /></a>
                  ))}
                </div>
              )}
              {!(apiKey && engine.vision) && photos.length > 0 && (
                <p className="text-xs text-slate-600">{apiKey ? `${engine.label} can't read photos.` : "No automatic marker is set up."} Type your answer below from your sheet, <i>or</i> copy the photo prompt and attach the photos in claude.ai.</p>
              )}
            </div>
          )}
          {legibility && <p className="rounded bg-amber-50 p-2 text-xs text-amber-900">✍️ Legibility: {legibility}</p>}
          <div>
            <label className="label">{mode === "hand" ? "Transcription — check it against your sheet and fix any misreadings (not your own mistakes!)" : "Your answer"}</label>
            <textarea className="input min-h-[35vh] font-serif text-base leading-7" value={answer} onChange={(e) => setAnswer(e.target.value)} onBlur={save} spellCheck={false} />
            <div className={`mt-1 text-right text-sm ${wc < min ? "text-amber-700" : "text-emerald-700"}`}>Words: {wc} / {min}</div>
          </div>
          {busy && <div className="animate-pulse rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">⏳ {busy}</div>}
          <ErrorBox error={err} />
          <div className="flex flex-wrap gap-2">
            {apiKey && <button className="btn-primary" disabled={!!busy || !answer.trim()} onClick={mark}>✨ Mark with {engine.label}</button>}
            <CopyButton text={() => (answer.trim() ? t.copyPromptTemplate.replace("{{ANSWER}}", answer) : t.copyPromptPhotos)} label={answer.trim() ? "Copy marking prompt" : "Copy prompt (attach photos in claude.ai)"} className={apiKey ? "btn-secondary" : "btn-primary"} />
          </div>
          <details className="rounded-lg border border-slate-200 p-3" open={!apiKey}>
            <summary className="cursor-pointer text-sm font-medium">Paste Claude&apos;s reply (from claude.ai) to save the marks</summary>
            <p className="my-2 text-xs text-slate-500">Paste the whole reply — the app reads the JSON block at the end.</p>
            <textarea className="input min-h-32 font-mono text-xs" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="```json { … } ```" />
            <button className="btn-primary mt-2" disabled={!reply.trim()} onClick={savePaste}>Save pasted marks</button>
          </details>
        </>
      )}
    </section>
  );
}
