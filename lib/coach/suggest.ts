// Think mode, "Suggestions: On": turns findings into suggestions the student may accept, and keeps them honest
// while the text changes. Pure, shared by server and browser. Nothing here edits the student's text: the page
// replaces one range only after the student confirms it, and only if that range still says what it said.
import type { Crit, Direction, Finding } from "./rules";

/** Underline colour: red = grammar or spelling, blue = vocabulary or phrase, purple = the whole sentence. */
export type Tone = "grammar" | "vocab" | "sentence";
export const TONE_LABEL: Record<Tone, string> = { grammar: "Grammar or spelling", vocab: "Word choice", sentence: "Whole sentence" };

export interface Option {
  start: number;
  end: number;
  /** The text in start–end when the option was made. */
  from: string;
  text: string;
  note?: string;
}

export interface Suggestion {
  /** Unique on the page: rule, words and which occurrence. */
  key: string;
  /** "Ignore" hides every suggestion with this key for the rest of the session. */
  ignoreKey: string;
  rule: string;
  crit: Crit;
  tone: Tone;
  start: number;
  end: number;
  /** The text in start–end when the suggestion was made. */
  original: string;
  /** Replacements to choose from. Empty: only the question is shown. */
  options: Option[];
  reason?: string;
  question: string;
  clue: string;
  directions: Direction[];
}

/* ---------- placing findings in the text ---------- */

/** Where a whitespace-squeezed sentence (from splitSentences) sits in the original text, from `from` on. */
export function locate(text: string, p: string, from: number): { start: number; end: number } {
  const re = new RegExp(p.split(" ").map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+"), "g");
  re.lastIndex = from;
  const m = re.exec(text);
  return m ? { start: m.index, end: m.index + m[0].length } : { start: from, end: Math.min(text.length, from + p.length) };
}

/** Move a finding made on one sentence to its place in the whole text. */
export function shiftFinding(f: Finding, pos: number, len: number): Finding {
  const fixes = f.fixes?.map((x) => ({ ...x, start: x.start + pos, end: x.end + pos }));
  const moved: Finding = f.end > 0 ? { ...f, start: f.start + pos, end: f.end + pos } : { ...f, start: pos, end: pos + len, scope: "sentence" };
  return fixes ? { ...moved, fixes } : moved;
}

const isWhole = (f: Finding) => f.end === 0 || f.scope === "sentence";

/** The range to underline: the words found, the letters a fix touches, or the whole sentence. */
function rangeOf(f: Finding, text: string): [number, number] {
  if (!isWhole(f)) return [f.start, f.end];
  if (f.fixes?.length) return [Math.min(...f.fixes.map((x) => x.start)), Math.max(...f.fixes.map((x) => x.end))];
  if (f.end > 0) return [f.start, f.end];
  const a = text.length - text.trimStart().length;
  return [a, text.trimEnd().length];
}

/* ---------- what to show while typing ---------- */

const WORD = /[A-Za-z0-9'’-]/;

/** The word the caret is in or right after: it may still be being typed. */
export function typingWord(text: string, caret: number): [number, number] | null {
  if (caret <= 0 || !WORD.test(text[caret - 1] ?? "")) return null;
  let a = caret;
  while (a > 0 && WORD.test(text[a - 1])) a--;
  let b = caret;
  while (b < text.length && WORD.test(text[b])) b++;
  return [a, b];
}

const finished = (t: string) => /[.!?]["')]?\s*$/.test(t);

/**
 * Findings worth showing while the student types: never the word still being typed, never a missing full stop,
 * and remarks about a whole sentence only once that sentence has ended.
 */
export function liveFindings(text: string, fs: Finding[], caret: number): Finding[] {
  const w = typingWord(text, caret);
  return fs.filter((f) => {
    if (f.id === "full-stop") return false;
    const [s, e] = rangeOf(f, text);
    if (isWhole(f) && !f.fixes?.length) return finished(text.slice(s, e));
    return !(w && s < w[1] && w[0] < e);
  });
}

/* ---------- suggestions ---------- */

const numbers = (t: string) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((x) => x.replace(/,/g, "")).sort();
/** A suggestion may never add, drop or change a figure. */
export function figuresKept(before: string, after: string): boolean {
  const a = numbers(before);
  const b = numbers(after);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** The student's words around an option, before and after it is applied. */
export function preview(text: string, s: { start: number; end: number }, o: Option): { before: string; after: string } {
  const a = Math.min(s.start, o.start);
  const b = Math.max(s.end, o.end);
  return { before: text.slice(a, b), after: text.slice(a, o.start) + o.text + text.slice(o.end, b) };
}

export function toSuggestions(text: string, fs: Finding[]): Suggestion[] {
  const seen = new Map<string, number>();
  const out: Suggestion[] = [];
  for (const f of fs) {
    const [start, end] = rangeOf(f, text);
    if (start < 0 || end <= start || end > text.length) continue;
    const original = text.slice(start, end);
    const options = (f.fixes ?? [])
      .filter((x) => x.start >= 0 && x.end <= text.length && x.end > x.start)
      .map((x): Option => ({ start: x.start, end: x.end, from: text.slice(x.start, x.end), text: x.text, ...(x.note ? { note: x.note } : {}) }))
      .filter((o) => o.from !== o.text)
      .filter((o) => {
        const p = preview(text, { start, end }, o);
        return figuresKept(p.before, p.after);
      });
    const tone: Tone = isWhole(f) && !f.fixes?.length ? "sentence" : f.crit === "GRA" || f.id === "spelling" ? "grammar" : "vocab";
    const ignoreKey = `${f.id}|${original.toLowerCase()}`;
    const n = seen.get(ignoreKey) ?? 0;
    seen.set(ignoreKey, n + 1);
    out.push({
      key: `${ignoreKey}|${n}`, ignoreKey, rule: f.id, crit: f.crit, tone, start, end, original, options,
      ...(options.length && f.reason ? { reason: f.reason } : {}),
      question: f.question, clue: f.clue, directions: f.directions,
    });
  }
  return out.sort((a, b) => a.start - b.start);
}

/** True when the text still says what it said when the suggestion was made. */
export function stillValid(text: string, s: Suggestion): boolean {
  return text.slice(s.start, s.end) === s.original && s.options.every((o) => text.slice(o.start, o.end) === o.from);
}

/**
 * After an edit, keep the suggestions the edit did not touch (moved to their new place) and drop the rest.
 * A suggestion next to the edit is dropped too when the edit changed the word it sits in.
 */
export function shiftForEdit(prev: string, next: string, list: Suggestion[]): Suggestion[] {
  if (prev === next) return list;
  const max = Math.min(prev.length, next.length);
  let p = 0;
  while (p < max && prev[p] === next[p]) p++;
  let q = 0;
  while (q < max - p && prev[prev.length - 1 - q] === next[next.length - 1 - q]) q++;
  const editEnd = prev.length - q;
  const delta = next.length - prev.length;
  const out: Suggestion[] = [];
  for (const s of list) {
    const lo = Math.min(s.start, ...s.options.map((o) => o.start));
    const hi = Math.max(s.end, ...s.options.map((o) => o.end));
    let moved: Suggestion | null = null;
    if (hi < p || (hi === p && !WORD.test(next[p] ?? ""))) moved = s;
    else if (lo > editEnd || (lo === editEnd && !WORD.test(next[lo + delta - 1] ?? "")))
      moved = { ...s, start: s.start + delta, end: s.end + delta, options: s.options.map((o) => ({ ...o, start: o.start + delta, end: o.end + delta })) };
    if (moved && stillValid(next, moved)) out.push(moved);
  }
  return out;
}

export const applyOption = (text: string, o: Option) => text.slice(0, o.start) + o.text + text.slice(o.end);

/** Where a quoted piece of the text is, if it is there exactly once (an AI quotes words, never positions). */
export function findOnce(text: string, quote: string): number {
  if (!quote) return -1;
  const i = text.indexOf(quote);
  return i < 0 || text.indexOf(quote, i + 1) >= 0 ? -1 : i;
}

/* ---------- showing the difference ---------- */

export interface Part {
  t: string;
  changed: boolean;
}

/** Word-level difference: the student's words with the removed parts marked, and the new words with the added parts marked. */
export function diffWords(a: string, b: string): { before: Part[]; after: Part[] } {
  const x = a.match(/\s+|[^\s]+/g) ?? [];
  const y = b.match(/\s+|[^\s]+/g) ?? [];
  const L = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const before: Part[] = [];
  const after: Part[] = [];
  const push = (list: Part[], t: string, changed: boolean) => {
    const last = list.at(-1);
    if (last && last.changed === changed) last.t += t;
    else list.push({ t, changed });
  };
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      push(before, x[i], false);
      push(after, y[j], false);
      i++;
      j++;
    } else if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) push(after, y[j++], !/^\s+$/.test(y[j - 1]));
    else push(before, x[i++], !/^\s+$/.test(x[i - 1]));
  }
  return { before, after };
}

/** What "Questions only" gets: the findings exactly as before suggestions existed, with no replacements. */
export const questionsOnly = (fs: Finding[]): Finding[] => fs.map(({ fixes: _f, reason: _r, scope: _s, ...f }) => f);
