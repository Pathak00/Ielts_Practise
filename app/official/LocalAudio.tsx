"use client";
// Plays audio files from the user's own computer or phone (e.g. the audio that comes with a Cambridge IELTS book).
// The files are never uploaded: the browser plays them directly.
import { useEffect, useRef, useState } from "react";

export default function LocalAudio() {
  const [files, setFiles] = useState<{ name: string; url: string }[]>([]);
  const [i, setI] = useState(0);
  const [rate, setRate] = useState(1);
  const ref = useRef<HTMLAudioElement>(null);

  useEffect(() => () => files.forEach((f) => URL.revokeObjectURL(f.url)), [files]);
  useEffect(() => {
    if (ref.current) ref.current.playbackRate = rate;
  }, [rate, i]);

  return (
    <section className="card space-y-3">
      <div>
        <h2 className="h2">🎧 Play your own test audio here</h2>
        <p className="muted">
          Have a Cambridge IELTS book or another official test with audio files? Choose the files (Part 1–4) and they play right here while you
          type your answers below. Nothing is uploaded.
        </p>
      </div>
      <input
        type="file"
        accept="audio/*"
        multiple
        className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-semibold file:text-indigo-700"
        onChange={(e) => {
          const list = Array.from(e.target.files ?? [])
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
            .map((f) => ({ name: f.name, url: URL.createObjectURL(f) }));
          setFiles(list);
          setI(0);
        }}
      />
      {files.length > 0 && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {files.map((f, k) => (
              <button key={f.url} className={k === i ? "chip chip-active" : "chip"} onClick={() => setI(k)}>
                {k + 1}. {f.name.replace(/\.[a-z0-9]+$/i, "")}
              </button>
            ))}
          </div>
          <audio
            ref={ref}
            key={files[i].url}
            src={files[i].url}
            controls
            className="w-full"
            onEnded={() => i < files.length - 1 && setI(i + 1)}
            onLoadedMetadata={(e) => (e.currentTarget.playbackRate = rate)}
            autoPlay={i > 0}
          />
          <div className="flex items-center gap-2 text-sm text-slate-600">
            Speed
            <select className="input w-auto py-1" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
              <option value={0.85}>0.85×</option>
              <option value={1}>1× (exam)</option>
            </select>
            <span className="text-xs">The next file starts automatically, like the real test.</span>
          </div>
        </>
      )}
    </section>
  );
}
