"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/* Minimal typings for the (prefixed) Web Speech API. */
interface SRAlternative { transcript: string }
interface SRResult { isFinal: boolean; 0: SRAlternative; length: number }
interface SREvent { resultIndex: number; results: { length: number; [i: number]: SRResult } }
interface SpeechRec {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SREvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start(): void;
  stop(): void;
}

function getSR(): (new () => SpeechRec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechSupport() {
  const secure = typeof window !== "undefined" && window.isSecureContext;
  return {
    recognition: Boolean(getSR()),
    recording: typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined",
    synthesis: typeof window !== "undefined" && "speechSynthesis" in window,
    secure,
  };
}

let cachedVoice: SpeechSynthesisVoice | null | undefined;
function pickVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice !== undefined && cachedVoice !== null) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  cachedVoice = voices.find((v) => v.lang === "en-GB" && /female|libby|sonia|serena|kate|google uk english female/i.test(v.name)) ?? voices.find((v) => v.lang === "en-GB") ?? voices.find((v) => v.lang.startsWith("en")) ?? null;
  return cachedVoice;
}

/** Speak text with the browser voice; resolves when finished. */
export function speak(text: string, rate = 0.95): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return resolve();
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice();
    if (v) u.voice = v;
    u.lang = v?.lang ?? "en-GB";
    u.rate = rate;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
    // Safety net: some mobile browsers never fire onend.
    setTimeout(resolve, Math.max(3000, text.length * 120));
  });
}

/** Records audio (MediaRecorder) and transcribes live (Web Speech API, Chrome/Edge). */
export function useRecorder() {
  const [recording, setRecording] = useState(false);
  const [finalText, setFinalText] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRec | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const activeRef = useRef(false);
  const streamRef = useRef<MediaStream | null>(null);
  const startedAt = useRef(0);
  const finalRef = useRef("");

  const start = useCallback(async () => {
    setError(null);
    finalRef.current = "";
    setFinalText("");
    setInterim("");
    chunksRef.current = [];
    activeRef.current = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      mr.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      mr.start(1000);
      mediaRef.current = mr;
    } catch (e) {
      setError(`Microphone unavailable: ${(e as Error).message}. On a phone over LAN you need HTTPS (npm run dev:https).`);
    }
    const SR = getSR();
    if (SR) {
      const rec = new SR();
      rec.lang = "en-GB";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (e) => {
        let inter = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) {
            finalRef.current = (finalRef.current + " " + r[0].transcript).replace(/\s+/g, " ").trim();
            setFinalText(finalRef.current);
          } else inter += r[0].transcript;
        }
        setInterim(inter);
      };
      rec.onerror = (e) => {
        if (e.error !== "no-speech" && e.error !== "aborted") setError(`Speech recognition: ${e.error}`);
      };
      rec.onend = () => {
        // Chrome stops after silences; keep it going while we are recording.
        if (activeRef.current) {
          try {
            rec.start();
          } catch {
            /* already started */
          }
        }
      };
      try {
        rec.start();
      } catch {
        /* ignore */
      }
      recRef.current = rec;
    } else {
      setError("Live transcription needs Chrome or Edge. Audio is still recorded; type the transcript afterwards.");
    }
    startedAt.current = Date.now();
    setRecording(true);
  }, []);

  /** Stops and returns { audio, transcript, durationSec }. */
  const stop = useCallback(async (): Promise<{ audio: Blob | null; transcript: string; durationSec: number }> => {
    activeRef.current = false;
    const durationSec = (Date.now() - startedAt.current) / 1000;
    try {
      recRef.current?.stop();
    } catch {
      /* ignore */
    }
    const mr = mediaRef.current;
    let audio: Blob | null = null;
    if (mr && mr.state !== "inactive") {
      audio = await new Promise<Blob>((resolve) => {
        mr.onstop = () => resolve(new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" }));
        mr.stop();
      });
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setRecording(false);
    // give recognition a moment to flush the final result
    await new Promise((r) => setTimeout(r, 600));
    const transcript = (finalRef.current + " " + (interimRef.current || "")).replace(/\s+/g, " ").trim();
    return { audio, transcript, durationSec };
  }, []);

  const interimRef = useRef("");
  useEffect(() => {
    interimRef.current = interim;
  }, [interim]);

  /** Current full text (final + interim) — used to split answers per question. */
  const snapshot = useCallback(() => (finalRef.current + " " + interimRef.current).replace(/\s+/g, " ").trim(), []);

  useEffect(
    () => () => {
      activeRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        /* ignore */
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  return { recording, finalText, interim, error, start, stop, snapshot };
}
