"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ClientListening } from "@/lib/listening";
import type { QResult } from "@/lib/qsets";
import { QuestionSetView, type Answers } from "@/components/questions";
import { postJson, ErrorBox, Band, fmtClock } from "@/components/ui";
import { formatBand } from "@/lib/scoring";
import { loadVoices, assignVoices, narratorVoice, speakLine, genderOf, type VoiceChoice } from "@/components/voices";

interface Result {
  attemptId: number;
  correct: number;
  total: number;
  pct: number;
  band: number;
  results: QResult[];
}

type Item =
  | { k: "audio"; part: number }
  | { k: "say"; part: number; t: string }
  | { k: "line"; part: number; idx: number; s: string; t: string }
  | { k: "pause"; part: number; secs: number; say?: string };

/** End-of-test time: 2 minutes to check on computer, 10 minutes to transfer answers on paper. */
const reviewSecs = (format: "computer" | "paper") => (format === "paper" ? 600 : 120);

function findCI(text: string, needle: string) {
  const norm = (s: string) => s.replace(/[‘’]/g, "'").replace(/[“”]/g, '"').toLowerCase();
  return norm(text).indexOf(norm(needle));
}

export default function ListeningTest({ test, mode, reasons, mockId, format = "computer" }: { test: ClientListening; mode: "exam" | "practice"; reasons: string[]; mockId?: number; format?: "computer" | "paper" }) {
  const exam = mode === "exam";
  const real = test.kind === "real";
  const audioRef = useRef<HTMLAudioElement>(null);
  const [stage, setStage] = useState<"intro" | "playing" | "review" | "done">("intro");
  const [answers, setAnswers] = useState<Answers>({});
  const [flags, setFlags] = useState<Set<number>>(new Set());
  const [current, setCurrent] = useState(test.parts[0].questionSets[0].questions[0].n);
  const [partIdx, setPartIdx] = useState(0);
  const [pos, setPos] = useState(0);
  const [paused, setPaused] = useState(false);
  const [pauseLeft, setPauseLeft] = useState(0);
  const [reviewLeft, setReviewLeft] = useState(() => reviewSecs(format));
  const [rate, setRate] = useState(() => (real ? (test.parts[0].audio?.speed ?? 1) : 1));
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [focusEvidence, setFocusEvidence] = useState<number | null>(null);
  const [started] = useState(() => Date.now());
  const run = useRef(0); // bump to stop the player
  const pausedRef = useRef(false);
  const skipRef = useRef(false);
  const rateRef = useRef(1);
  const submittedRef = useRef(false);
  rateRef.current = rate;
  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = rate;
  }, [rate]);

  useEffect(() => {
    loadVoices().then(setVoices);
    return () => {
      run.current++;
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  const items = useMemo<Item[]>(() => {
    const out: Item[] = [];
    test.parts.forEach((p, pi) => {
      if (p.audio) {
        // real recording: silent reading time, then the recording itself (no computer voice at all)
        const first = p.script[0];
        out.push({ k: "pause", part: pi, secs: first && "pause" in first ? first.pause : 30 });
        out.push({ k: "audio", part: pi });
        if (pi < test.parts.length - 1) out.push({ k: "pause", part: pi, secs: exam ? 10 : 5 });
        return;
      }
      out.push({ k: "say", part: pi, t: `Part ${p.n}.` });
      p.script.forEach((l, idx) => {
        if ("pause" in l) out.push({ k: "pause", part: pi, secs: l.pause, say: l.say });
        else out.push({ k: "line", part: pi, idx, s: l.s, t: l.t });
      });
      out.push({ k: "say", part: pi, t: `That is the end of Part ${p.n}.` });
      if (pi < test.parts.length - 1) out.push({ k: "pause", part: pi, secs: exam ? 10 : 5 });
    });
    if (!real) out.push({ k: "say", part: test.parts.length - 1, t: "That is the end of the listening test." });
    return out;
  }, [test, exam]);

  const choices = useMemo(() => {
    const m: Record<number, Record<string, VoiceChoice>> = {};
    test.parts.forEach((p, pi) => (m[pi] = assignVoices(p.speakers, voices)));
    return { parts: m, narrator: narratorVoice(voices) };
  }, [test, voices]);

  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    run.current++;
    window.speechSynthesis?.cancel();
    audioRef.current?.pause();
    setBusy(true);
    try {
      const r = await postJson<Result>("/api/listening/submit", {
        testId: test.id,
        parts: test.parts.map((p) => p.n),
        answers,
        durationSec: (Date.now() - started) / 1000,
        mockId,
      });
      setResult(r);
      setStage("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      submittedRef.current = false;
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }, [answers, test, started, mockId]);

  const play = useCallback(
    async (from: number) => {
      const my = ++run.current;
      const cancelled = () => run.current !== my || pausedRef.current;
      for (let i = from; i < items.length; i++) {
        if (run.current !== my) return;
        setPos(i);
        const it = items[i];
        setPartIdx((cur) => (cur === it.part ? cur : it.part));
        if (it.k === "audio") {
          const el = audioRef.current;
          const a = test.parts[it.part].audio!;
          if (el) {
            el.src = `/listening-audio/${a.file}`;
            el.playbackRate = rateRef.current;
            await new Promise<void>((resolve) => {
              const done = () => {
                clearInterval(watch);
                el.onended = null;
                el.onerror = null;
                resolve();
              };
              el.onended = done;
              el.onerror = () => {
                setErr(`Couldn't play the recording "${a.file}". Run "npm run fetch-audio" on the computer that runs the app, then reload.`);
                done();
              };
              const watch = setInterval(() => {
                if (run.current !== my) {
                  el.pause();
                  done();
                }
              }, 200);
              el.play().catch(() => {});
            });
          }
        } else if (it.k === "say") await speakLine(it.t, choices.narrator, rateRef.current, cancelled);
        else if (it.k === "line") await speakLine(it.t, choices.parts[it.part][it.s] ?? choices.narrator, rateRef.current, cancelled);
        else {
          if (it.say) await speakLine(it.say, choices.narrator, rateRef.current, cancelled);
          skipRef.current = false;
          for (let s = it.secs; s > 0; s--) {
            if (cancelled() || skipRef.current) break;
            setPauseLeft(s);
            await new Promise((r) => setTimeout(r, 1000));
          }
          setPauseLeft(0);
        }
        if (pausedRef.current) return; // resume replays this item
        if (run.current !== my) return;
        await new Promise((r) => setTimeout(r, it.k === "line" ? 280 : 150));
      }
      if (run.current === my) {
        setPos(items.length);
        setStage("review");
      }
    },
    [items, choices],
  );

  // exam: 2 minutes (computer) or 10 minutes (paper) after the recording, then auto-submit
  useEffect(() => {
    if (stage !== "review" || !exam || result) return;
    if (reviewLeft <= 0) {
      submit();
      return;
    }
    const t = setTimeout(() => setReviewLeft((x) => x - 1), 1000);
    return () => clearTimeout(t);
  }, [stage, exam, reviewLeft, result, submit]);

  const start = () => {
    setStage("playing");
    pausedRef.current = false;
    play(0);
  };
  const togglePause = () => {
    const it = items[pos];
    if (it?.k === "audio" && audioRef.current) {
      const el = audioRef.current;
      if (el.paused) {
        el.play().catch(() => {});
        setPaused(false);
      } else {
        el.pause();
        setPaused(true);
      }
      return;
    }
    if (pausedRef.current) {
      pausedRef.current = false;
      setPaused(false);
      play(pos);
    } else {
      pausedRef.current = true;
      setPaused(true);
      run.current++;
      window.speechSynthesis.cancel();
    }
  };
  const jumpPart = (pi: number) => {
    const i = items.findIndex((x) => x.part === pi);
    pausedRef.current = false;
    setPaused(false);
    window.speechSynthesis.cancel();
    audioRef.current?.pause();
    setStage("playing");
    play(i);
  };
  const replayLine = async (pi: number, idx: number) => {
    const p = test.parts[pi];
    const l = p.script[idx];
    if ("pause" in l) return;
    run.current++;
    window.speechSynthesis.cancel();
    const my = run.current;
    await speakLine(l.t, choices.parts[pi][l.s] ?? choices.narrator, rateRef.current, () => run.current !== my);
  };

  const setAns = (n: number, v: string | string[]) => setAnswers((a) => ({ ...a, [n]: v }));
  const resultFor = (n: number) => result?.results.find((r) => r.n === n);
  const allQ = useMemo(
    () =>
      test.parts.flatMap((p, pi) =>
        p.questionSets.flatMap((s) => s.questions.flatMap((q) => (q.selectCount ? Array.from({ length: q.selectCount }, (_, i) => ({ n: q.n + i, base: q.n, pi })) : [{ n: q.n, base: q.n, pi }]))),
      ),
    [test],
  );
  const answered = (n: number, base: number) => {
    const v = answers[base];
    if (Array.isArray(v)) return v.length > n - base;
    return Boolean(v && String(v).trim());
  };

  useEffect(() => {
    if (focusEvidence === null) return;
    const q = allQ.find((x) => x.base === focusEvidence);
    if (q) setPartIdx(q.pi);
    const t = setTimeout(() => document.getElementById(`ev-${focusEvidence}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
    return () => clearTimeout(t);
  }, [focusEvidence, allQ]);

  const noVoices = !real && typeof window !== "undefined" && (!("speechSynthesis" in window) || (voices.length === 0 && stage !== "intro"));
  const part = test.parts[partIdx];
  const cur = items[pos];
  const progress = Math.min(100, Math.round((pos / items.length) * 100));
  const hasNatural = voices.some((v) => /natural|online|neural|google/i.test(v.name));

  /* ---------- intro ---------- */
  if (stage === "intro")
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <Link href="/listening" className="text-sm font-medium text-slate-500 hover:text-indigo-700">← Listening</Link>
        <div>
          <div className="eyebrow">{exam ? "Exam conditions" : "Practice mode"}</div>
          <h1 className="h1">{test.title}{test.parts.length === 1 ? ` · Part ${test.parts[0].n}` : ""}</h1>
          <p className="mt-1 text-slate-600">
            {test.parts.length} part{test.parts.length > 1 ? "s" : ""} · {allQ.length} questions · about {test.parts.length * 7} minutes
          </p>
        </div>
        <div className="card space-y-3 text-sm">
          <div className="font-semibold">How it works</div>
          <ul className="list-disc space-y-1 pl-5 text-slate-700">
            {real ? (
              <li>These are <b>real recordings of real people</b> (VOA Learning English, public domain). The questions are on screen; answer while you listen.</li>
            ) : (
              <li>The recording is read aloud by your browser, with a different voice for each speaker. The questions are on screen; answer while you listen.</li>
            )}
            {real && <li>The speakers talk slowly for learners, so the app plays them at about <b>1.15×</b>, which is close to real IELTS speed. You can change this below.</li>}
            {exam ? (
              <>
                <li>Like the real test you hear it <b>once</b>. There are pauses to read the questions before each section.</li>
                {format === "paper" ? (
                  <li>When the recording ends you get <b>10 minutes</b> to transfer and check your answers (as on the paper answer sheet), then it is marked automatically.</li>
                ) : (
                  <li>Like the computer-delivered test, you type answers straight into the boxes as you listen. When the recording ends you get <b>2 minutes</b> to check them, then it is marked automatically.</li>
                )}
              </>
            ) : (
              <>
                <li>You can pause, skip the reading pauses, change the speed and jump between parts.</li>
                <li>Submit whenever you like.</li>
              </>
            )}
            <li>After marking you see the correct answers, the full transcript and where each answer was said.</li>
          </ul>
          {!real && !hasNatural && voices.length > 0 && (
            <p className="rounded-lg bg-amber-50 p-2 text-amber-900">
              Tip: open this page in <b>Microsoft Edge</b> (or Chrome) for natural-sounding British, Australian and American voices. The voices on this browser sound robotic.
            </p>
          )}
          {!real && voices.length === 0 && <p className="rounded-lg bg-amber-50 p-2 text-amber-900">Loading voices… If nothing happens, use Microsoft Edge or Chrome.</p>}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {!real && <button className="btn-secondary" onClick={() => speakLine("This is a sound check. If you can hear this clearly, you are ready to start.", choices.narrator, rate, () => false)}>🔈 Sound check</button>}
            {real ? (
              <select className="input w-auto" value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Speed">
                <option value={1}>1× (original, slow)</option>
                <option value={1.15}>1.15× (≈ IELTS speed)</option>
                <option value={1.3}>1.3× (challenge)</option>
              </select>
            ) : (
              !exam && (
                <select className="input w-auto" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
                  <option value={0.85}>Slower</option>
                  <option value={1}>Normal speed</option>
                  <option value={1.1}>Faster</option>
                </select>
              )
            )}
          </div>
        </div>
        <button className="btn-primary btn-lg w-full" onClick={start}>▶ Start {exam ? "the test" : "listening"}</button>
      </div>
    );

  /* ---------- test / results ---------- */
  return (
    <div className="-mx-4 -mt-4 flex flex-col">
      <audio ref={audioRef} preload="auto" className="hidden" />
      <div className="sticky top-0 z-20 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-semibold">{test.title}</div>
            <div className="text-xs text-slate-500">
              {stage === "playing" && cur
                ? cur.k === "pause"
                  ? `⏸ Read the questions · ${pauseLeft}s`
                  : cur.k === "audio" ? `🔊 Section ${test.parts[cur.part].n} · recording${paused ? " (paused)" : ""}` : `🔊 Part ${test.parts[cur.part].n}${cur.k === "line" ? ` · ${test.parts[cur.part].speakers.find((s) => s.id === cur.s)?.name ?? ""} speaking` : ""}`
                : stage === "review"
                  ? exam
                    ? `Recording finished · check your answers · ${fmtClock(reviewLeft)}`
                    : "Recording finished · submit when ready"
                  : result
                    ? "Marked"
                    : ""}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {stage === "playing" && (
              <>
                {!exam && cur?.k === "pause" && <button className="btn-ghost" onClick={() => (skipRef.current = true)}>Skip pause ⏭</button>}
                <button className="btn-secondary" onClick={togglePause} title={exam ? "You can't pause in the real test" : undefined}>{paused ? "▶ Resume" : "⏸ Pause"}</button>
              </>
            )}
            {!exam && stage !== "done" && (
              <select className="input w-auto py-1" value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Speed">
                {(real ? [1, 1.15, 1.3] : [0.85, 1, 1.1]).map((r) => <option key={r} value={r}>{r}×</option>)}
              </select>
            )}
            {!result ? (
              <button className="btn-primary" disabled={busy} onClick={submit}>Submit</button>
            ) : mockId ? (
              <Link className="btn-primary" href={`/mock/${mockId}`}>Continue mock →</Link>
            ) : (
              <Link className="btn-secondary" href="/listening">Back to Listening</Link>
            )}
          </div>
        </div>
        {stage === "playing" && (
          <div className="mt-2 h-1.5 rounded-full bg-slate-100">
            <div className="h-1.5 rounded-full bg-indigo-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
      <ErrorBox error={err} />
      {noVoices && <p className="m-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">This browser has no English voices, so it can&apos;t play the recording. Open the app in Microsoft Edge or Chrome.</p>}

      {result && (
        <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 bg-slate-50 px-4 py-3">
          <Band value={result.band} />
          <div className="text-sm">
            <div className="text-lg font-bold">{result.correct}/{result.total} correct · {Math.round(result.pct)}%</div>
            <div className="text-slate-600">
              {test.parts.length === 4 ? "Band from the official conversion table" : "Scaled band"} ≈ {formatBand(result.band)} <span className="tag-approx">approx.</span>
            </div>
          </div>
          <div className="text-xs text-slate-500">Tap “Heard in the recording” to see where each answer was said. Tag wrong answers with a reason; it feeds your progress page.</div>
        </div>
      )}

      {test.parts.length > 1 && (
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 pt-2">
          {test.parts.map((p, pi) => {
            const qs = allQ.filter((q) => q.pi === pi);
            return (
              <button key={p.n} onClick={() => setPartIdx(pi)} className={`whitespace-nowrap rounded-t-lg border border-b-0 px-3 py-1.5 text-sm ${partIdx === pi ? "border-slate-200 bg-slate-50 font-semibold text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
                Part {p.n} <span className="text-xs text-slate-400">({qs.filter((q) => answered(q.n, q.base)).length}/{qs.length})</span>
                {stage === "playing" && cur?.part === pi && " 🔊"}
              </button>
            );
          })}
        </div>
      )}

      <div className={`grid gap-0 ${result ? "md:grid-cols-2" : ""}`}>
        <div className="bg-slate-50 px-4 py-4">
          <div className="mb-3 rounded-lg bg-white p-3 text-sm text-slate-700">
            <b>{real ? "Section" : "Part"} {part.n}:</b> {part.context}
            {part.audio && (
              <span className="mt-1 block text-xs text-slate-500">
                Recording: {part.audio.sourceName}, “{part.title}” ·{" "}
                <a className="text-indigo-700 hover:underline" href={part.audio.sourceUrl} target="_blank" rel="noreferrer">original page ↗</a> · {part.audio.license}
              </span>
            )}
            {!exam && stage !== "done" && (
              <button className="ml-2 text-xs font-semibold text-indigo-700 hover:underline" onClick={() => jumpPart(partIdx)}>▶ Play this part from the start</button>
            )}
          </div>
          {part.questionSets.map((s) => (
            <QuestionSetView
              key={s.id}
              set={s}
              answers={answers}
              setAns={setAns}
              flags={flags}
              toggleFlag={(n) => setFlags((f) => { const x = new Set(f); if (x.has(n)) x.delete(n); else x.add(n); return x; })}
              current={current}
              setCurrent={setCurrent}
              disabled={!!result}
              resultFor={resultFor}
              reasons={reasons}
              attemptId={result?.attemptId}
              showEvidence={setFocusEvidence}
              evidenceLabel="Heard in the recording"
            />
          ))}
          {test.parts.length > 1 && partIdx < test.parts.length - 1 && (
            <button className="btn-secondary w-full" onClick={() => setPartIdx(partIdx + 1)}>Next: Part {test.parts[partIdx + 1].n} →</button>
          )}
        </div>

        {result && (
          <div className="border-l border-slate-200 bg-white px-5 py-4">
            <h2 className="mb-1 text-lg font-bold">Transcript · {part.audio ? "Section" : "Part"} {part.n}</h2>
            {part.audio ? (
              <>
                <p className="mb-2 text-xs text-slate-500">Green = where an answer was said. Use the player to listen again and find each answer.</p>
                <audio key={part.audio.file} controls preload="none" src={`/listening-audio/${part.audio.file}`} className="mb-3 w-full" onPlay={(e) => (e.currentTarget.playbackRate = rate)} />
              </>
            ) : (
              <p className="mb-3 text-xs text-slate-500">Green = where an answer was said. Tap ▶ to hear a line again.</p>
            )}
            <div className="space-y-2 text-[15px] leading-7">
              {part.script.map((l, idx) => {
                if ("pause" in l) return l.say ? <p key={idx} className="text-xs italic text-slate-400">[{l.say}]</p> : null;
                const sp = part.speakers.find((s) => s.id === l.s);
                const ev = result.results
                  .filter((r) => part.questionSets.some((s) => s.questions.some((q) => q.n === r.n)))
                  .map((r) => ({ r, i: findCI(l.t, r.evidence) }))
                  .filter((x) => x.i >= 0)
                  .sort((a, b) => a.i - b.i);
                const segs: React.ReactNode[] = [];
                let at = 0;
                for (const { r, i } of ev) {
                  if (i < at) continue;
                  segs.push(<span key={`t${i}`}>{l.t.slice(at, i)}</span>);
                  segs.push(
                    <mark key={`m${i}`} id={`ev-${r.n}`} className={`rounded-sm ${focusEvidence === r.n ? "bg-emerald-300" : "bg-emerald-100"} underline decoration-emerald-500`} title={`Answer to Q${r.n}`}>
                      {l.t.slice(i, i + r.evidence.length)}
                      <sup className="ml-0.5 text-[10px] font-bold text-emerald-700">{r.n}</sup>
                    </mark>,
                  );
                  at = i + r.evidence.length;
                }
                segs.push(<span key="end">{l.t.slice(at)}</span>);
                return (
                  <div key={idx} className="flex gap-2">
                    {!part.audio && <button className="mt-1 h-6 w-6 shrink-0 rounded-full bg-slate-100 text-xs hover:bg-indigo-100" title="Play this line" onClick={() => replayLine(partIdx, idx)}>▶</button>}
                    <p>
                      {!part.audio && <b className="text-slate-500">{sp?.name ?? l.s}: </b>}{segs}
                    </p>
                  </div>
                );
              })}
            </div>
            {!part.audio && <p className="mt-4 text-xs text-slate-400">
              Voices: {part.speakers.map((s) => `${s.name} → ${choices.parts[partIdx][s.id]?.voice?.name ?? "default"}${choices.parts[partIdx][s.id]?.voice && genderOf(choices.parts[partIdx][s.id].voice!) !== s.gender ? " (pitch-shifted)" : ""}`).join(" · ")}
            </p>}
          </div>
        )}
      </div>

      <div className="sticky bottom-14 z-10 flex gap-1 overflow-x-auto border-t border-slate-200 bg-white px-3 py-2 md:bottom-0">
        {allQ.map(({ n, base, pi }, k) => {
          const r = resultFor(base);
          const ok = r ? (r.maxMarks > 1 ? n - base < r.marks : r.marks > 0) : null;
          return (
            <button
              key={n}
              onClick={() => {
                setPartIdx(pi);
                setCurrent(base);
                setTimeout(() => document.getElementById(`q-${base}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 60);
              }}
              className={`relative h-8 min-w-8 rounded border text-xs font-semibold ${k > 0 && allQ[k - 1].pi !== pi ? "ml-3" : ""} ${
                ok === true ? "border-emerald-500 bg-emerald-500 text-white" : ok === false ? "border-red-500 bg-red-500 text-white" : answered(n, base) ? "border-slate-700 bg-slate-700 text-white" : "border-slate-300 bg-white"
              } ${current === base ? "ring-2 ring-indigo-500" : ""}`}
            >
              {n}
              {flags.has(base) && <span className="absolute -right-1 -top-1 text-[10px]">🚩</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
