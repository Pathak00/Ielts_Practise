"use client";
// Do a test from a Cambridge IELTS book you own: the audio opens from the book's own links (the QR-code links),
// you answer here, then type the key from the back of the book and get marked. The book's questions are read from
// the book itself: they are copyrighted, so the app only provides the answer sheet.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { LISTENING_TYPES, LISTENING_TYPE_LABELS, ERROR_REASONS } from "@/lib/official";
import { parseNumberedList, isCorrect } from "@/lib/answers";
import { rawToBand, formatBand } from "@/lib/scoring";
import { ErrorBox, Band } from "@/components/ui";
import LocalAudio from "@/app/official/LocalAudio";
import { camId, CAM_NEWEST } from "@/lib/cambridge-plan";

type Section = "listening" | "reading";
const DEFAULT_TEMPLATE = "https://www.cambridge.org/ELT_IELTS{book}_t{test}_audio{part}";
const BOOKS = Array.from({ length: CAM_NEWEST }, (_, i) => CAM_NEWEST - i);
const GROUPS: Record<Section, { label: string; from: number; to: number }[]> = {
  listening: [1, 2, 3, 4].map((p) => ({ label: `Part ${p}`, from: p * 10 - 9, to: p * 10 })),
  reading: [
    { label: "Passage 1", from: 1, to: 13 },
    { label: "Passage 2", from: 14, to: 26 },
    { label: "Passage 3", from: 27, to: 40 },
  ],
};
const NUMS = Array.from({ length: 40 }, (_, i) => i + 1);

interface Saved { my: Record<number, string>; key: Record<number, string>; type: Record<number, string>; reason: Record<number, string>; startedAt?: number }
const empty = (): Saved => ({ my: {}, key: {}, type: {}, reason: {} });

function useLocal<T>(k: string, init: () => T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(init);
  const loaded = useRef<string | null>(null);
  useEffect(() => {
    try {
      const s = localStorage.getItem(k);
      setV(s ? (JSON.parse(s) as T) : init());
    } catch {
      setV(init());
    }
    loaded.current = k;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  return [v, (nv: T) => { setV(nv); if (loaded.current === k) localStorage.setItem(k, JSON.stringify(nv)); }];
}

export default function BookTest({ initialSection, initialBook, initialTest, readingLabels }: { initialSection: Section; initialBook?: number; initialTest?: number; readingLabels: Record<string, string> }) {
  const [section, setSection] = useState<Section>(initialSection);
  const [book, setBook] = useState(initialBook ?? CAM_NEWEST);
  const [test, setTest] = useState(initialTest ?? 1);
  const [template, setTemplate] = useLocal("book:template", () => DEFAULT_TEMPLATE);
  const [data, setData] = useLocal<Saved>(`book:${section}:${book}:${test}`, empty);
  const [stage, setStage] = useState<"answer" | "check">("answer");
  const [result, setResult] = useState<{ raw: number; band: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [clearArm, setClearArm] = useState(false);
  /** The result saved from this screen: the next save overwrites it, and it can be undone. */
  const [savedId, setSavedId] = useState<number | null>(null);
  const [replaced, setReplaced] = useState(false);
  const [dup, setDup] = useState<{ id: number; raw: number | null; band: number | null; createdAt: string } | null>(null);
  const [partialArm, setPartialArm] = useState(false);
  const [undoArm, setUndoArm] = useState(false);
  const [now, setNow] = useState(Date.now());
  const types = section === "listening" ? (LISTENING_TYPES as readonly string[]) : Object.keys(readingLabels);
  const labels = section === "listening" ? LISTENING_TYPE_LABELS : readingLabels;
  const minutes = section === "listening" ? 30 : 60;

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { setStage("answer"); setResult(null); setSavedId(null); setDup(null); setPartialArm(false); setUndoArm(false); }, [section, book, test]);

  const url = (part: number) => template.replace("{book}", String(book)).replace("{test}", String(test)).replace("{part}", String(part));
  const openAudio = (part: number) => {
    if (!data.startedAt) setData({ ...data, startedAt: Date.now() });
    window.open(url(part), "ieltsAudio", "width=520,height=420");
  };
  const elapsed = data.startedAt ? Math.floor((now - data.startedAt) / 1000) : 0;
  const left = minutes * 60 - elapsed;
  const fmt = (s: number) => `${Math.floor(Math.abs(s) / 60)}:${String(Math.abs(s) % 60).padStart(2, "0")}`;

  const marked = useMemo(() => NUMS.map((n) => (data.key[n]?.trim() ? isCorrect(data.my[n] ?? "", [data.key[n]]) : null)), [data]);
  const raw = marked.filter((m) => m === true).length;
  const keyCount = NUMS.filter((n) => data.key[n]?.trim()).length;
  const answered = NUMS.filter((n) => data.my[n]?.trim()).length;
  useEffect(() => setPartialArm(false), [keyCount]);

  const set = (field: "my" | "key" | "type" | "reason", n: number, v: string) => setData({ ...data, [field]: { ...data[field], [n]: v } });
  const paste = (field: "my" | "key", text: string) => {
    const m = parseNumberedList(text);
    setData({ ...data, [field]: { ...data[field], ...m } });
  };
  const setGroupType = (from: number, to: number, t: string) => {
    const type = { ...data.type };
    for (let n = from; n <= to; n++) type[n] = t;
    setData({ ...data, type });
  };

  /** Save, or overwrite `replaceId`. Without either option, an earlier save of the same book test is detected and the user chooses. */
  async function save(opts: { replaceId?: number; asNew?: boolean } = {}) {
    setBusy(true);
    setErr(null);
    setPartialArm(false);
    try {
      const rows = NUMS.map((n) => ({ n, my: data.my[n] ?? "", key: data.key[n] ?? "", type: data.type[n] ?? "unknown", reason: data.reason[n] ?? "" }));
      const replaceId = opts.replaceId ?? (opts.asNew ? undefined : savedId ?? undefined);
      const res = await fetch("/api/official", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section, source: `Cambridge IELTS ${book} Academic`, test: `Test ${test}`, mode: "answers", rows, kind: "official", contentId: camId(book, test, section),
          durationSec: data.startedAt ? Math.min(elapsed, 3 * 3600) : undefined,
          replaceId,
          onDuplicate: opts.asNew ? "new" : "ask",
        }),
      });
      const r = await res.json().catch(() => ({}));
      if (res.status === 409 && r.duplicate) {
        setDup(r.duplicate);
        return;
      }
      if (!res.ok) throw new Error(r.error || `Request failed (${res.status})`);
      setDup(null);
      setResult(r);
      setSavedId(r.id);
      setReplaced(!!r.replaced);
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  async function undo() {
    if (!savedId) return;
    if (!undoArm) return setUndoArm(true);
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/attempts/${savedId}`, { method: "DELETE" });
      const r = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(r.error || `Request failed (${res.status})`);
      setResult(null);
      setSavedId(null);
      setReplaced(false);
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
      setUndoArm(false);
    }
  }

  const onSaveClick = () => {
    // A missing key counts as wrong, so a half-filled key gives a falsely low band: confirm first.
    if (keyCount < 40 && !partialArm) return setPartialArm(true);
    save();
  };

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label">Section</label>
            <select className="input" value={section} onChange={(e) => setSection(e.target.value as Section)}>
              <option value="listening">Listening</option>
              <option value="reading">Reading (Academic)</option>
            </select>
          </div>
          <div>
            <label className="label">Book</label>
            <select className="input" value={book} onChange={(e) => setBook(Number(e.target.value))}>
              {BOOKS.map((b) => <option key={b} value={b}>Cambridge IELTS {b}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Test</label>
            <select className="input" value={test} onChange={(e) => setTest(Number(e.target.value))}>
              {[1, 2, 3, 4].map((t) => <option key={t} value={t}>Test {t}</option>)}
            </select>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Read the questions in your book and write your answers below. They are saved on this device as you type, so you can stop and come back.
        </p>
      </section>

      {section === "listening" && (
        <section className="card space-y-3">
          <div>
            <h2 className="h2">🎧 Audio from your book&apos;s links</h2>
            <p className="muted">
              Each button opens that part&apos;s audio from Cambridge in a small window, so this answer sheet stays open. Play the parts in order and
              don&apos;t pause, like the real test. (If Cambridge asks you to sign in or enter a code from the book, do that once in the window.)
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[1, 2, 3, 4].map((p) => (
              <button key={p} className="btn-primary" onClick={() => openAudio(p)}>▶ Part {p} audio ↗</button>
            ))}
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-600">Link not working? Change the link pattern</summary>
            <div className="mt-2 space-y-1.5">
              <p className="text-xs text-slate-500">
                Use the link from your book&apos;s QR code, with <code>{"{book}"}</code>, <code>{"{test}"}</code> and <code>{"{part}"}</code> where the numbers go.
                Part 1 of this test opens: <a className="underline" href={url(1)} target="_blank" rel="noreferrer">{url(1)}</a>
              </p>
              <div className="flex gap-2">
                <input className="input font-mono text-xs" value={template} onChange={(e) => setTemplate(e.target.value)} />
                <button className="btn-secondary" onClick={() => setTemplate(DEFAULT_TEMPLATE)}>Reset</button>
              </div>
            </div>
          </details>
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-600">Or play audio files you downloaded</summary>
            <div className="mt-2"><LocalAudio /></div>
          </details>
        </section>
      )}

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="h2">{stage === "answer" ? "Your answer sheet" : "Check with the answer key"}</h2>
          <div className="flex items-center gap-3 text-sm">
            {stage === "answer" && (data.startedAt ? (
              <span className={left < 0 ? "font-mono text-red-600" : "font-mono"}>⏱ {left < 0 ? "+" : ""}{fmt(left)} {left < 0 ? "over" : "left"}</span>
            ) : (
              <button className="btn-secondary" onClick={() => setData({ ...data, startedAt: Date.now() })}>Start {minutes}-min timer</button>
            ))}
            <span className="text-slate-500">{answered}/40 answered</span>
          </div>
        </div>

        {stage === "check" && (
          <div className="space-y-2 rounded-lg bg-slate-50 p-3">
            <p className="text-sm">
              Type the answer key from the back of your book next to each answer (or paste it all in the box). Alternatives: <code>a / b</code>; optional words in
              brackets: <code>(the) river</code>. The key is remembered for this test.
            </p>
            <textarea className="input h-20 font-mono text-xs" placeholder={"1 Harrington\n2 9.30 / half past nine\n3 B"} onBlur={(e) => { if (e.target.value) { paste("key", e.target.value); e.target.value = ""; } }} />
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {GROUPS[section].map((g) => (
            <div key={g.label} className="rounded-lg border border-slate-200">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5">
                <span className="text-sm font-semibold">{g.label} <span className="font-normal text-slate-500">· Q{g.from}–{g.to}</span></span>
                {stage === "check" && (
                  <select className="input w-auto py-0.5 text-xs" defaultValue="" onChange={(e) => e.target.value && setGroupType(g.from, g.to, e.target.value)} title="Question type for all in this group (for your type statistics)">
                    <option value="">Set type for all…</option>
                    {types.map((t) => <option key={t} value={t}>{labels[t]}</option>)}
                  </select>
                )}
              </div>
              <div className="divide-y divide-slate-100">
                {NUMS.filter((n) => n >= g.from && n <= g.to).map((n) => {
                  const m = marked[n - 1];
                  return (
                    <div key={n} className={`flex flex-wrap items-center gap-2 px-2 py-1 ${stage === "check" && m === true ? "bg-emerald-50" : stage === "check" && m === false ? "bg-red-50" : ""}`}>
                      <span className="w-6 text-right font-mono text-xs text-slate-500">{n}</span>
                      <input aria-label={`Answer ${n}`} className="input min-w-0 flex-1 py-1" value={data.my[n] ?? ""} onChange={(e) => set("my", n, e.target.value)} disabled={stage === "check" && !!result} />
                      {stage === "check" && (
                        <>
                          <input aria-label={`Key ${n}`} placeholder="key" className="input min-w-0 flex-1 py-1" value={data.key[n] ?? ""} onChange={(e) => set("key", n, e.target.value)} />
                          <span className="w-4 text-center">{m === true ? "✓" : m === false ? "✗" : ""}</span>
                          {m === false && <div className="flex w-full gap-2 pl-8">
                            <select className="input flex-1 py-0.5 text-xs" value={data.type[n] ?? ""} onChange={(e) => set("type", n, e.target.value)}>
                              <option value="">Type (optional)</option>
                              {types.map((t) => <option key={t} value={t}>{labels[t]}</option>)}
                            </select>
                            {(
                              <select className="input flex-1 py-0.5 text-xs" value={data.reason[n] ?? ""} onChange={(e) => set("reason", n, e.target.value)}>
                                <option value="">Why wrong? (optional)</option>
                                {ERROR_REASONS.map((x) => <option key={x}>{x}</option>)}
                              </select>
                            )}
                          </div>}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <ErrorBox error={err} />
        {stage === "answer" ? (
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => setStage("check")}>Finished: check my answers →</button>
            <button className="btn-secondary" onClick={() => { if (clearArm) { setData({ ...empty(), key: data.key, type: data.type }); setClearArm(false); } else setClearArm(true); }}>{clearArm ? "Click again to clear (key is kept)" : "Clear answers"}</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">Score: <b>{raw}/40</b> ({keyCount}/40 keys entered)</span>
            <Band value={rawToBand(raw)} />
            {result ? (
              <>
                <span className="text-sm text-emerald-700">{replaced ? "Updated" : "Saved"} ✓ {result.raw}/40 → band {formatBand(result.band)} · <Link className="underline" href={`/${section}`}>back to {section}</Link></span>
                <button className="btn-secondary" disabled={busy} onClick={() => { setResult(null); setUndoArm(false); }} title="Fill in or correct the key, then save again: this result is overwritten, not duplicated">✎ Fix key &amp; save again</button>
                <button className={undoArm ? "btn-primary bg-red-600 hover:bg-red-700" : "btn-secondary"} disabled={busy} onClick={undo}>{undoArm ? "Click again to delete this result" : "↶ Undo save"}</button>
              </>
            ) : (
              <>
                <button className="btn-primary" disabled={busy || keyCount === 0} onClick={onSaveClick}>
                  {partialArm ? `Save anyway with ${keyCount}/40 keys` : savedId ? "Save again (replaces my result)" : "Save result"}
                </button>
                <button className="btn-secondary" onClick={() => { setStage("answer"); setPartialArm(false); }}>← Back to answers</button>
              </>
            )}
          </div>
        )}
        {stage === "check" && partialArm && !result && (
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            Only <b>{keyCount} of 40</b> answer keys are filled in. Questions without a key are counted as wrong, so your band would be too low. Fill in the missing keys, or click again to save anyway.
          </p>
        )}
        {dup && !result && (
          <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p>
              You already saved Cambridge {book} Test {test} {section === "listening" ? "Listening" : "Reading"} on <b>{new Date(dup.createdAt).toLocaleString()}</b>: {dup.raw ?? "?"}/40
              {dup.band !== null ? ` (band ${formatBand(dup.band)})` : ""}. Replace that result with this one ({raw}/40), or keep both?
            </p>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy} onClick={() => save({ replaceId: dup.id })}>Replace earlier result</button>
              <button className="btn-secondary" disabled={busy} onClick={() => save({ asNew: true })}>Keep both (new attempt)</button>
              <button className="btn-secondary" disabled={busy} onClick={() => setDup(null)}>Cancel</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
