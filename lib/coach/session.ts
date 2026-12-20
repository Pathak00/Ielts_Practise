// Shape of a Think mode session, and the small decisions made from it. Pure, shared by server and browser.
import type { Finding } from "./rules";
import type { Level } from "./plan";

export interface SentenceState {
  /** Every version that was checked, first to last. */
  drafts: string[];
  /** Text in the box now. */
  text: string;
  kept?: string;
  /** Why the change works, or why the sentence stays as it is. */
  note?: string;
  /** How many times more help was asked for. */
  clues: number;
  /** Rule ids found in the very first version. */
  first: string[];
  /** Rule ids still open when the sentence was kept. */
  open: string[];
  level: Level;
  /** "Suggestions: On": replacements the student confirmed, oldest first. Optional: older sessions have none. */
  accepted?: AcceptedSuggestion[];
  /** Suggestions the student chose to ignore (Suggestion.ignoreKey); they stay hidden for the rest of the session. */
  ignored?: string[];
}

export interface AcceptedSuggestion {
  rule: string;
  before: string;
  after: string;
  reason?: string;
  at: string;
}

export interface CoachState {
  plan: string[];
  planned: boolean;
  level: Level;
  /** Number of kept sentences when the level last changed. */
  levelSince: number;
  sentences: Record<string, SentenceState>;
  choices: { id: string; pick: "a" | "b" | "either"; why: string }[];
  seconds: number;
}

export const emptyState = (level: Level): CoachState => ({ plan: [], planned: false, level, levelSince: 0, sentences: {}, choices: [], seconds: 0 });
export const emptySentence = (level: Level): SentenceState => ({ drafts: [], text: "", clues: 0, first: [], open: [], level });

/** Help is revealed in this order. Higher levels start further back. */
export const STEPS = ["count", "where", "question", "clue", "directions"] as const;
export const startStep = (l: Level) => (l === 1 ? 2 : l === 2 ? 1 : 0);

/** The most useful things to look at first; the rest wait until these are dealt with. */
const ORDER = ["figure", "no-position", "no-reason", "no-comparison", "no-figures", "t1-opinion", "fragment", "verb-form", "agreement", "base-verb", "comma-splice"];
export function prioritise(fs: Finding[], habits: Record<string, number> = {}): Finding[] {
  const rank = (f: Finding) => (ORDER.includes(f.id) ? ORDER.indexOf(f.id) : 50) - Math.min(20, habits[f.id] ?? 0);
  return [...fs].sort((a, b) => rank(a) - rank(b) || a.start - b.start);
}

/**
 * Move the level after three sentences in a row that were easy (or hard) at the current one.
 * Level 4 changes the whole page, so it is only offered at the start of a session.
 */
export function nextLevel(level: Level, recent: SentenceState[]): Level {
  if (level === 4 || recent.length < 3) return level;
  const last = recent.slice(-3);
  if (level < 3 && last.every((s) => s.first.length <= 1 && s.clues <= 1)) return (level + 1) as Level;
  if (level > 1 && last.every((s) => s.clues >= 4)) return (level - 1) as Level;
  return level;
}

export interface SessionSummary {
  sentences: number;
  /** Weaknesses per first draft. */
  firstDraft: number;
  /** Extra help per sentence. */
  clues: number;
  fixed: Record<string, number>;
  open: Record<string, number>;
}

export function summarise(st: CoachState): SessionSummary {
  const kept = Object.values(st.sentences).filter((s) => s.kept);
  const n = kept.length || 1;
  const fixed: Record<string, number> = {};
  const open: Record<string, number> = {};
  for (const s of kept) {
    for (const id of new Set(s.first)) if (!s.open.includes(id)) fixed[id] = (fixed[id] ?? 0) + 1;
    for (const id of new Set(s.open)) open[id] = (open[id] ?? 0) + 1;
  }
  return { sentences: kept.length, firstDraft: kept.reduce((a, s) => a + s.first.length, 0) / n, clues: kept.reduce((a, s) => a + s.clues, 0) / n, fixed, open };
}

/** Suggested starting level from the last finished sentences of earlier sessions. */
export function suggestLevel(history: SentenceState[]): Level {
  const last = history.slice(-10);
  if (last.length < 6) return 1;
  const issues = last.reduce((a, s) => a + s.first.length, 0) / last.length;
  const clues = last.reduce((a, s) => a + s.clues, 0) / last.length;
  const lv = last[last.length - 1].level;
  if (issues <= 0.8 && clues <= 0.8) return Math.min(4, lv + 1) as Level;
  if (issues >= 3 && clues >= 3) return Math.max(1, lv - 1) as Level;
  return lv;
}

export function assemble(slots: { key: string; para: string }[], st: CoachState): string {
  const paras: string[] = [];
  for (const p of [...new Set(slots.map((s) => s.para))]) {
    const t = slots.filter((s) => s.para === p).map((s) => st.sentences[s.key]?.kept?.trim()).filter(Boolean).join(" ");
    if (t) paras.push(t);
  }
  return paras.join("\n\n");
}
