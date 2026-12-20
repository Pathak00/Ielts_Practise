"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { WritingTaskEntry } from "@/lib/writing";
import { CopyButton, ErrorBox, postJson } from "@/components/ui";
import { countWords } from "@/lib/prompts";
import MarkView, { markerLabel } from "@/components/WritingMarkView";
import { Visual } from "@/components/charts";
import type { VisualData } from "@/lib/content-schemas";

type TaskView = WritingTaskEntry & { promptText: string; copyPromptTemplate: string; copyPromptPhotos: string; rewritePromptTemplate: string; needsModel: boolean; visual?: VisualData; visualTitle?: string; bookRef?: string; model?: string; overview?: string };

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
  const [rwBusy, setRwBusy] = useState<string | null>(null);
  const [rwErr, setRwErr] = useState<string | null>(null);
  const [rwReply, setRwReply] = useState("");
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
      return;
    } finally {
      setBusy(null);
    }
    // Marks are saved and shown first; the full Band 8 rewrite follows on its own (a failure here never affects the marks).
    await generateRewrite();
  }

  async function generateRewrite() {
    setRwErr(null);
    setRwBusy(`Writing your whole answer at Band 8 with ${engine.label}… (${engine.wait}). Your marks are already saved.`);
    try {
      await postJson("/api/writing/rewrite", { attemptId, idx });
      router.refresh();
    } catch (e) {
      setRwErr(String((e as Error).message ?? e));
    } finally {
      setRwBusy(null);
    }
  }

  async function saveRewritePaste() {
    setRwErr(null);
    try {
      await postJson("/api/writing/rewrite", { attemptId, idx, reply: rwReply });
      setRwReply("");
      router.refresh();
    } catch (e) {
      setRwErr(String((e as Error).message ?? e));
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
      <details className="rounded-lg bg-slate-50 p-2 text-sm" open>
        <summary className="cursor-pointer font-medium">The question{t.task === 1 ? " and chart" : ""}</summary>
        <p className="mt-2 whitespace-pre-line font-medium">{t.promptText}</p>
        {t.task === 1 &&
          (t.visual ? (
            <div className="mt-2 rounded-lg border border-slate-200 bg-white p-2"><Visual data={t.visual} title={t.visualTitle} /></div>
          ) : (
            <div className="mt-2 rounded-lg border border-sky-200 bg-sky-50 p-3">
              📘 The chart is in your book{t.bookRef ? `: ${t.bookRef}, Writing Task 1` : ""}. Keep it open beside you.
              {t.visualDescription?.trim() && <p className="mt-1 whitespace-pre-line text-xs text-slate-600"><b>Your notes on the chart:</b> {t.visualDescription}</p>}
            </div>
          ))}
      </details>

      {t.mark && !editing ? (
        <>
          <MarkView task={t.task} mark={t.mark} taskBand={t.taskBand!} answer={t.answer} legibility={t.legibilityNotes} markedBy={t.markedBy} model={t.model} overview={t.overview} />
          <FullRewritePanel
            t={t}
            apiKey={apiKey}
            engine={engine}
            busy={rwBusy}
            err={rwErr}
            reply={rwReply}
            setReply={setRwReply}
            onGenerate={generateRewrite}
            onSavePaste={saveRewritePaste}
          />
        </>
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

/** The candidate's whole answer next to a full Band 8 rewrite of it. */
function FullRewritePanel({
  t,
  apiKey,
  engine,
  busy,
  err,
  reply,
  setReply,
  onGenerate,
  onSavePaste,
}: {
  t: TaskView;
  apiKey: boolean;
  engine: EngineView;
  busy: string | null;
  err: string | null;
  reply: string;
  setReply: (s: string) => void;
  onGenerate: () => void;
  onSavePaste: () => void;
}) {
  const fr = t.fullRewrite;
  const needsModel = t.needsModel;
  const stale = fr && fr.basedOn.trim() !== t.answer.trim();
  const min = t.task === 1 ? 150 : 250;
  return (
    <div className="space-y-3 border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Your whole answer → Band 8 rewrite</h3>
        {fr && (
          <div className="flex flex-wrap gap-2">
            <CopyButton text={fr.rewrite} label="Copy Band 8 version" />
            {apiKey && <button className="btn-secondary" disabled={!!busy} onClick={onGenerate}>↻ Rewrite again</button>}
          </div>
        )}
      </div>
      {fr ? (
        <>
          <p className="text-xs text-slate-500">
            Same task, ideas and data as yours, organised and written at Band 8 · written {markerLabel(fr.by)} · {countWords(fr.rewrite)} words (yours: {countWords(fr.basedOn)}, minimum {min})
          </p>
          {stale && <p className="rounded bg-amber-50 p-2 text-xs text-amber-900">You edited your answer after this rewrite was made, so it is based on your earlier version.{apiKey ? " Use “Rewrite again” for a fresh one." : ""}</p>}
          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-lg bg-red-50 p-3 text-sm">
              <div className="label">Yours</div>
              <p className="whitespace-pre-line font-serif leading-7">{fr.basedOn}</p>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3 text-sm">
              <div className="label">Band 8</div>
              <p className="whitespace-pre-line font-serif leading-7">{fr.rewrite}</p>
            </div>
          </div>
          {fr.changes.length > 0 && (
            <div>
              <div className="mb-1 text-sm font-medium">What changed</div>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {fr.changes.map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </div>
          )}
          {fr.modelAnswer && (
            <div className="space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold">Complete Band 8 model answer</div>
                  <div className="text-xs text-slate-500">A full answer to the same task, start to finish, written {markerLabel(fr.by)} · {countWords(fr.modelAnswer)} words</div>
                </div>
                <CopyButton text={fr.modelAnswer} label="Copy model answer" />
              </div>
              <p className="whitespace-pre-line font-serif text-sm leading-7">{fr.modelAnswer}</p>
            </div>
          )}
          {needsModel && !fr.modelAnswer && (
            <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              <p>This task has no complete model answer in the app (only a short overview). {apiKey ? "Use “Rewrite again” to get one, or copy" : "Copy"} the prompt below into claude.ai: it asks for your rewrite <i>and</i> a complete Band 8 answer, start to finish.</p>
              <CopyButton text={() => t.rewritePromptTemplate.replace("{{ANSWER}}", () => t.answer)} label="Copy rewrite + model answer prompt" />
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            See your complete answer rewritten at Band 8 — every paragraph, keeping your task, ideas and data — to compare organisation, transitions, vocabulary and grammar.
            {needsModel && " You also get a complete Band 8 model answer to the task, start to finish."}
          </p>
          <div className="flex flex-wrap gap-2">
            {apiKey && <button className="btn-primary" disabled={!!busy} onClick={onGenerate}>✨ Rewrite my whole answer with {engine.label}</button>}
            <CopyButton text={() => t.rewritePromptTemplate.replace("{{ANSWER}}", () => t.answer)} label="Copy rewrite prompt" className={apiKey ? "btn-secondary" : "btn-primary"} />
          </div>
        </>
      )}
      {busy && <div className="animate-pulse rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">⏳ {busy}</div>}
      <ErrorBox error={err} />
      {(!fr || (needsModel && !fr.modelAnswer)) && (
        <details className="rounded-lg border border-slate-200 p-3" open={!apiKey}>
          <summary className="cursor-pointer text-sm font-medium">Paste the rewrite from claude.ai</summary>
          <p className="my-2 text-xs text-slate-500">Paste the whole reply: the app reads the JSON block at the end, or uses the text as it is.</p>
          <textarea className="input min-h-32 font-mono text-xs" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="```json { &quot;rewrite&quot;: … } ```" />
          <button className="btn-primary mt-2" disabled={!reply.trim()} onClick={onSavePaste}>Save pasted rewrite</button>
        </details>
      )}
    </div>
  );
}
