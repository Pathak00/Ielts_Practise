"use client";
// Think mode, "Suggestions: On". The writing box stays a real <textarea>; a layer behind it draws the underlines.
// Nothing here changes the student's text except replace(), and that runs only after "Yes, replace".
import { useEffect, useRef, useState } from "react";
import { CRIT_LABEL } from "@/lib/coach/rules";
import { TONE_LABEL, diffWords, preview, stillValid, type Option, type Part, type Suggestion, type Tone } from "@/lib/coach/suggest";

const UNDERLINE: Record<Tone, string> = {
  grammar: "decoration-red-500 decoration-wavy",
  vocab: "decoration-blue-500 decoration-wavy",
  sentence: "decoration-purple-500 decoration-dotted",
};
const DOT: Record<Tone, string> = { grammar: "bg-red-500", vocab: "bg-blue-500", sentence: "bg-purple-500" };

/**
 * The underlines, drawn in a copy of the text that sits exactly behind the textarea: same box, font, padding,
 * line height and wrapping. Its text is transparent, so only the underlines show through.
 * Whole-sentence remarks get a layer of their own, a little lower, so word-level underlines inside them stay visible.
 */
export function Backdrop({ text, marks, active, className, scrollTop }: { text: string; marks: Suggestion[]; active: string | null; className: string; scrollTop: number }) {
  const words = marks.filter((m) => m.tone !== "sentence");
  const sentences = marks.filter((m) => m.tone === "sentence");
  return (
    <>
      {sentences.length > 0 && <Layer text={text} marks={sentences} active={active} className={className} scrollTop={scrollTop} offset="underline-offset-[9px]" />}
      {/* only the bottom layer paints the box's background, or it would hide the layer below */}
      <Layer text={text} marks={words} active={active} className={className} scrollTop={scrollTop} offset="underline-offset-[5px]" clear={sentences.length > 0} />
    </>
  );
}

function Layer({ text, marks, active, className, scrollTop, offset, clear = false }: { text: string; marks: Suggestion[]; active: string | null; className: string; scrollTop: number; offset: string; clear?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = scrollTop;
  }, [scrollTop, text]);
  const out: React.ReactNode[] = [];
  let at = 0;
  for (const m of marks) {
    if (m.start < at) continue; // overlapping: the first one wins
    out.push(text.slice(at, m.start));
    out.push(
      <span key={m.key} data-tone={m.tone} className={`underline decoration-2 ${offset} ${UNDERLINE[m.tone]} ${m.key === active ? "rounded-sm bg-amber-100" : ""}`}>
        {text.slice(m.start, m.end)}
      </span>,
    );
    at = m.end;
  }
  out.push(text.slice(at), "\u200b"); // keeps a final empty line the same height as in the textarea
  return (
    <div ref={ref} aria-hidden className={`${className} pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words`} style={{ color: "transparent", ...(clear ? { background: "transparent" } : {}) }}>
      {out}
    </div>
  );
}

/** The live suggestions as buttons under the box, so they can be reached with Tab as well as by clicking the text. */
export function SuggestionList({ list, open, onOpen }: { list: Suggestion[]; open: string | null; onOpen: (key: string) => void }) {
  if (!list.length) return null;
  const sorted = [...list.filter((s) => s.tone !== "sentence"), ...list.filter((s) => s.tone === "sentence")];
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm" aria-label="Suggestions">
      {sorted.slice(0, 8).map((s) => (
        <button key={s.key} type="button" aria-pressed={s.key === open} onClick={() => onOpen(s.key)} className={s.key === open ? "chip-active" : "chip"}>
          <span className={`mr-1.5 inline-block h-2 w-2 rounded-full ${DOT[s.tone]}`} aria-hidden />
          <span className="sr-only">{TONE_LABEL[s.tone]}: </span>
          {s.tone === "sentence" ? "Whole sentence" : s.original.length > 28 ? s.original.slice(0, 27) + "…" : s.original}
        </button>
      ))}
      {list.length > 8 && <span className="muted">+{list.length - 8} more</span>}
    </div>
  );
}

function Diff({ parts, kind }: { parts: Part[]; kind: "del" | "add" }) {
  return (
    <span className="font-serif text-[16px]">
      {parts.map((p, i) =>
        p.changed ? (
          <mark key={i} className={`rounded px-0.5 ${kind === "del" ? "bg-red-100 text-red-900" : "bg-emerald-100 text-emerald-900"}`}>
            {p.t}
          </mark>
        ) : (
          <span key={i}>{p.t}</span>
        ),
      )}
    </span>
  );
}

/**
 * One suggestion: my words, the suggested words with the difference marked, a short reason and the criterion.
 * "Use this" only asks; the text changes on "Yes, replace".
 */
export function SuggestionCard({ s, text, onReplace, onIgnore, onClose, focus }: {
  s: Suggestion; text: string; focus: boolean;
  onReplace: (s: Suggestion, o: Option) => void; onIgnore: (s: Suggestion) => void; onClose: () => void;
}) {
  const [ask, setAsk] = useState<number | null>(null);
  const [why, setWhy] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const yes = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) card.current?.focus();
  }, [focus, s.key]);
  useEffect(() => {
    if (ask !== null) yes.current?.focus();
  }, [ask]);
  const valid = stillValid(text, s);
  const diffOf = (x: Option) => {
    const v = preview(text, s, x);
    return diffWords(v.before, v.after);
  };
  const first = s.options[0] ? diffOf(s.options[0]) : null;
  const o = ask !== null ? s.options[ask] : null;
  const p = o ? preview(text, s, o) : null;
  return (
    <div
      ref={card} tabIndex={-1} role="group" aria-label={`Suggestion: ${TONE_LABEL[s.tone]}`}
      onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); ask !== null ? setAsk(null) : onClose(); } }}
      className="space-y-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-indigo-200"
    >
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <span className={`inline-block h-2 w-2 rounded-full ${DOT[s.tone]}`} aria-hidden />
        {TONE_LABEL[s.tone]} · helps {CRIT_LABEL[s.crit].toLowerCase()}
      </div>
      {!valid ? (
        <p className="text-sm">You have changed these words since, so this suggestion no longer applies.</p>
      ) : s.options.length ? (
        <>
          {first && <p className="text-sm"><span className="text-slate-500">Your words: </span><Diff parts={first.before} kind="del" /></p>}
          <ul className="space-y-2">
            {s.options.map((x, i) => {
              const d = diffOf(x);
              return (
                <li key={i} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2">
                  <span className="text-sm">
                    <Diff parts={d.after} kind="add" />
                    {x.note && <span className="text-slate-600">: {x.note}</span>}
                  </span>
                  <button type="button" className="btn-secondary" disabled={ask !== null} onClick={() => setAsk(i)}>Use this</button>
                </li>
              );
            })}
          </ul>
          {s.reason && <p className="text-sm text-slate-700">{s.reason}</p>}
        </>
      ) : (
        <p className="text-[15px] font-medium leading-relaxed">{s.question}</p>
      )}

      {o && p && valid && (
        <div role="alertdialog" aria-label="Confirm the replacement" className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm">
          <p>Replace “<span className="font-serif">{p.before}</span>” with “<span className="font-serif">{p.after}</span>”?</p>
          <div className="flex flex-wrap gap-2">
            <button ref={yes} type="button" className="btn-primary" onClick={() => onReplace(s, o)}>Yes, replace</button>
            <button type="button" className="btn-secondary" onClick={() => setAsk(null)}>No, keep mine</button>
          </div>
        </div>
      )}

      {why && (
        <div className="space-y-2 border-t border-slate-100 pt-2 text-sm">
          {s.options.length > 0 && <p className="font-medium">{s.question}</p>}
          <p className="text-slate-700"><b>Clue.</b> {s.clue}</p>
          {s.directions.length > 0 && (
            <ul className="space-y-1">{s.directions.map((x) => <li key={x.text}><b className="font-semibold">{x.text}</b><span className="text-slate-600">: {x.note}</span></li>)}</ul>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-1">
        <button type="button" className="btn-ghost" aria-expanded={why} onClick={() => setWhy(!why)}>{why ? "Hide why" : "Why?"}</button>
        <button type="button" className="btn-ghost" onClick={() => onIgnore(s)}>Ignore</button>
        <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
