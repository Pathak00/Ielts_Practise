"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useRecorder, speak, speechSupport } from "@/components/speech";
import { useCountdown, TimerDisplay, postJson, ErrorBox, fmtClock } from "@/components/ui";

export interface SessionPart {
  part: 1 | 2 | 3;
  title: string;
  questions: string[];
  cue?: { title: string; bullets: string[]; closing: string };
  contentId: string;
}

interface Done { part: 1 | 2 | 3; title: string; questions: string[]; transcript: string; durationSec: number; audio: Blob | null }

const INTRO: Record<number, string> = {
  1: "In this first part, I'd like to ask you some questions about yourself.",
  2: "Now I'm going to give you a topic, and I'd like you to talk about it for one to two minutes. Before you talk, you'll have one minute to think about what you're going to say. You can make some notes if you wish.",
  3: "We've been talking about a topic, and I'd like to discuss with you one or two more general questions related to this.",
};

export default function SpeakingSession({ parts, title, mockId }: { parts: SessionPart[]; title: string; mockId?: number }) {
  const [examiner, setExaminer] = useState(true);
  const [pi, setPi] = useState(0); // part index
  const [qi, setQi] = useState(0); // question index
  const [stage, setStage] = useState<"ready" | "prep" | "answer" | "saving">("ready");
  const [done, setDone] = useState<Done[]>([]);
  const [notes, setNotes] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [support, setSupport] = useState<ReturnType<typeof speechSupport> | null>(null);
  const boundaries = useRef<number[]>([]);
  const rec = useRecorder();
  const router = useRouter();
  const part = parts[pi];

  useEffect(() => setSupport(speechSupport()), []);

  const prep = useCountdown(60, stage === "prep" && part?.part === 2, () => beginTalk());
  const talk = useCountdown(120, stage === "answer" && part?.part === 2, () => finishPart());
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (stage !== "answer") return;
    const t0 = Date.now();
    const id = setInterval(() => setElapsed((Date.now() - t0) / 1000), 500);
    return () => clearInterval(id);
  }, [stage, pi]);

  async function say(t: string) {
    if (examiner) await speak(t);
  }

  async function startPart() {
    setErr(null);
    setQi(0);
    boundaries.current = [];
    if (part.part === 2) {
      await say(INTRO[2]);
      setStage("prep");
      await say(`${part.cue!.title}`);
      return;
    }
    await say(INTRO[part.part]);
    await rec.start();
    setStage("answer");
    await say(part.questions[0]);
  }

  async function beginTalk() {
    await say("All right? Remember you have one to two minutes for this. I'll tell you when the time is up. Can you start speaking now, please?");
    await rec.start();
    setStage("answer");
  }

  async function nextQuestion() {
    boundaries.current.push(rec.snapshot().length);
    const n = qi + 1;
    setQi(n);
    await say(part.questions[n]);
  }

  async function finishPart() {
    if (stage === "saving") return;
    const r = await rec.stop();
    if (part.part === 2) await say("Thank you.");
    let transcript = r.transcript;
    if (part.part !== 2 && boundaries.current.length) {
      const cuts = [0, ...boundaries.current, transcript.length];
      transcript = cuts
        .slice(0, -1)
        .map((c, i) => `[Q${i + 1}] ${transcript.slice(c, cuts[i + 1]).trim()}`)
        .join("\n");
    }
    const asked = part.part === 2 ? [`${part.cue!.title} You should say: ${part.cue!.bullets.join("; ")}; ${part.cue!.closing}`] : part.questions.slice(0, qi + 1);
    const entry: Done = { part: part.part, title: part.title, questions: asked, transcript, durationSec: r.durationSec, audio: r.audio };
    const all = [...done, entry];
    setDone(all);
    setElapsed(0);
    if (pi + 1 < parts.length) {
      setPi(pi + 1);
      setStage("ready");
    } else {
      await save(all);
    }
  }

  async function save(all: Done[]) {
    setStage("saving");
    try {
      if (examiner) speak("Thank you. That is the end of the speaking test.");
      const { id } = await postJson<{ id: number }>("/api/speaking/attempt", {
        title,
        parts: all.map(({ audio: _a, ...rest }) => rest),
        contentIds: [...new Set(parts.map((p) => p.contentId))],
        mockId,
      });
      for (const [i, d] of all.entries()) {
        if (!d.audio || !d.audio.size) continue;
        const fd = new FormData();
        fd.set("attemptId", String(id));
        fd.set("idx", String(i));
        fd.set("audio", d.audio, `part${d.part}.webm`);
        await fetch("/api/speaking/audio", { method: "POST", body: fd });
      }
      router.push(`/speaking/attempt/${id}${mockId ? `?mock=${mockId}` : ""}`);
    } catch (e) {
      setErr(String((e as Error).message ?? e));
      setStage("ready");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">{title}</h1>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={examiner} onChange={(e) => setExaminer(e.target.checked)} /> 🗣️ Examiner mode (reads questions aloud)
        </label>
      </div>
      {support && (!support.secure || !support.recording) && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          🎙️ The microphone needs a secure page. On your phone, open the app via <b>https</b> (run <code>npm run dev:https</code>) — see README.
        </div>
      )}
      {support && !support.recognition && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Live transcription works in Chrome/Edge only. Your audio is still recorded and you can type the transcript afterwards.</div>
      )}
      <div className="flex gap-1 text-xs">
        {parts.map((p, i) => (
          <span key={i} className={`tag ${i < pi || (i === pi && stage === "saving") ? "bg-emerald-100 text-emerald-800" : i === pi ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>Part {p.part}</span>
        ))}
      </div>
      <ErrorBox error={err ?? rec.error} />

      {stage === "saving" ? (
        <div className="card animate-pulse">Saving your recording…</div>
      ) : part ? (
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="h2">Part {part.part} · {part.title}</h2>
            {stage === "prep" && <TimerDisplay left={prep.left} total={60} />}
            {stage === "answer" && part.part === 2 && <TimerDisplay left={talk.left} total={120} />}
            {stage === "answer" && part.part !== 2 && <span className="font-mono text-sm text-slate-500">{fmtClock(elapsed)}</span>}
          </div>

          {part.part === 2 && part.cue && stage !== "ready" && (
            <div className="rounded-xl border-2 border-slate-800 bg-white p-4">
              <p className="font-semibold">{part.cue.title}</p>
              <p className="mt-2 text-sm">You should say:</p>
              <ul className="ml-5 list-disc text-sm">{part.cue.bullets.map((b) => <li key={b}>{b}</li>)}</ul>
              <p className="text-sm">{part.cue.closing}</p>
            </div>
          )}
          {part.part === 2 && stage !== "ready" && (
            <textarea className="input h-24 text-sm" placeholder="Notes (1 minute prep)…" value={notes} onChange={(e) => setNotes(e.target.value)} />
          )}

          {part.part !== 2 && stage === "answer" && (
            <div className="rounded-xl bg-indigo-50 p-4">
              <div className="text-xs text-indigo-700">Question {qi + 1} of {part.questions.length}</div>
              <p className="text-lg font-medium">{part.questions[qi]}</p>
              {examiner && <button className="mt-1 text-xs text-indigo-700 hover:underline" onClick={() => speak(part.questions[qi])}>🔁 repeat question</button>}
            </div>
          )}

          {stage === "answer" && (
            <div className="min-h-16 rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-700">
              <span className="mr-2 inline-block h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
              {rec.finalText} <span className="text-slate-400">{rec.interim}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {stage === "ready" && <button className="btn-primary" onClick={startPart}>▶ Start Part {part.part}</button>}
            {stage === "prep" && <button className="btn-primary" onClick={beginTalk}>I&apos;m ready — start talking</button>}
            {stage === "answer" && part.part !== 2 && qi + 1 < part.questions.length && <button className="btn-primary" onClick={nextQuestion}>Next question →</button>}
            {stage === "answer" && (part.part === 2 || qi + 1 >= part.questions.length) && (
              <button className="btn-primary" onClick={finishPart}>{pi + 1 < parts.length ? `Finish Part ${part.part} →` : "Finish & save"}</button>
            )}
            {stage === "answer" && part.part !== 2 && qi + 1 < part.questions.length && <button className="btn-secondary" onClick={finishPart}>End part early</button>}
          </div>
          {stage === "ready" && part.part !== 2 && <p className="muted">The recording runs for the whole part. Press <b>Next question</b> after each answer — aim for 2–4 sentences (Part 1) or 4–6 sentences (Part 3).</p>}
          {stage === "ready" && part.part === 2 && <p className="muted">1 minute to prepare, then speak for up to 2 minutes. Recording stops automatically at 2:00.</p>}
        </div>
      ) : null}
    </div>
  );
}
