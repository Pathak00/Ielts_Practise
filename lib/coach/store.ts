import "server-only";
import { getDb } from "../db";
import { getTask1, getTask2 } from "../content";
import { logActivity, markUsed, saveAttempt } from "../data";
import { describeVisual } from "../visual-text";
import type { Task1, Task2 } from "../content-schemas";
import { chartFacts } from "./chart";
import { checkSentence, splitSentences, type CheckContext, type Finding, type Role } from "./rules";
import { slotsFor, type Level } from "./plan";
import { assemble, emptyState, summarise, type CoachState, type SentenceState, type SessionSummary } from "./session";
import { lexicon } from "./lexicon";
import { locate, shiftFinding } from "./suggest";

export interface CoachSession {
  id: number;
  contentId: string;
  task: 1 | 2;
  status: "open" | "done";
  attemptId: number | null;
  state: CoachState;
  createdAt: string;
  updatedAt: string;
}

/** A separate table, created on first use, so nothing that already exists is changed. */
function db() {
  const c = getDb().$client;
  c.exec(`CREATE TABLE IF NOT EXISTS coach_sessions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, content_id TEXT NOT NULL, task INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'open',
    attempt_id INTEGER, state TEXT NOT NULL, logged_sec INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);
  return c;
}

type Row = { id: number; content_id: string; task: 1 | 2; status: "open" | "done"; attempt_id: number | null; state: string; logged_sec: number; created_at: string; updated_at: string };
const toSession = (r: Row): CoachSession => ({ id: r.id, contentId: r.content_id, task: r.task, status: r.status, attemptId: r.attempt_id, state: JSON.parse(r.state), createdAt: r.created_at, updatedAt: r.updated_at });

export function findTask(contentId: string): Task1 | Task2 | undefined {
  return contentId.startsWith("T1-") ? getTask1().find((t) => t.id === contentId) : getTask2().find((t) => t.id === contentId);
}

export function createSession(contentId: string, level: Level): number {
  if (!findTask(contentId)) throw new Error("Question not found");
  const now = new Date().toISOString();
  const r = db()
    .prepare("INSERT INTO coach_sessions (content_id, task, state, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
    .run(contentId, contentId.startsWith("T1-") ? 1 : 2, JSON.stringify(emptyState(level)), now, now);
  return Number(r.lastInsertRowid);
}

const getRow = (id: number) => db().prepare("SELECT * FROM coach_sessions WHERE id = ?").get(id) as Row | undefined;

export function getSession(id: number): CoachSession | undefined {
  const r = getRow(id);
  return r && toSession(r);
}

export function listSessions(): CoachSession[] {
  return (db().prepare("SELECT * FROM coach_sessions ORDER BY updated_at DESC LIMIT 100").all() as Row[]).map(toSession);
}

/** Save progress. Study time is added to the activity log in blocks of five minutes, or at once when `flush` is set. */
export function saveState(id: number, state: CoachState, flush = false) {
  const r = getRow(id);
  if (!r) throw new Error("Session not found");
  const extra = state.seconds - r.logged_sec;
  const log = extra >= 300 || (flush && extra >= 30);
  if (log) logActivity("writing", extra / 60);
  db().prepare("UPDATE coach_sessions SET state = ?, logged_sec = ?, updated_at = ? WHERE id = ?").run(JSON.stringify(state), log ? state.seconds : r.logged_sec, new Date().toISOString(), id);
}

/**
 * Send a complete answer to the normal marking page.
 * kind "coached" keeps help-assisted work out of the band charts and the predicted score.
 */
export function finishSession(id: number): number {
  const s = getSession(id);
  if (!s) throw new Error("Session not found");
  if (s.attemptId) return s.attemptId;
  const task = findTask(s.contentId)!;
  const slots = slotsFor(task, s.state.level);
  if (slots.some((x) => !s.state.sentences[x.key]?.kept)) throw new Error("Finish every sentence first.");
  saveState(id, s.state, true);
  const attemptId = saveAttempt({
    section: "writing",
    kind: "coached",
    title: `${s.contentId} (Think mode)`,
    source: "typed",
    details: { mode: "typed", tasks: [{ task: s.task, contentId: s.contentId, answer: assemble(slots, s.state) }] },
    estimate: true,
  });
  markUsed(s.contentId, "writing");
  db().prepare("UPDATE coach_sessions SET status = 'done', attempt_id = ? WHERE id = ?").run(attemptId, id);
  return attemptId;
}

/* ---------- checking ---------- */

const CONTEXT_RULES = new Set(["capital", "full-stop", "comma-space", "repetition", "same-opening", "thin", "fragment", "too-long"]);

export function checkText(s: CoachSession, key: string, text: string): Finding[] {
  const task = findTask(s.contentId)!;
  const slots = slotsFor(task, s.state.level);
  const i = slots.findIndex((x) => x.key === key);
  if (i < 0) throw new Error("Unknown sentence");
  const previous = slots.slice(0, i).flatMap((x) => splitSentences(s.state.sentences[x.key]?.kept ?? ""));
  const base: Omit<CheckContext, "role" | "previous"> = {
    task: s.task,
    promptText: "data" in task ? `${task.title} ${task.prompt}` : task.prompt,
    chart: "data" in task ? chartFacts(task.data, task.title) : undefined,
    lexicon: lexicon(),
  };
  const parts = splitSentences(text);
  if (s.state.level < 4 && parts.length <= 1) return checkSentence(text, { ...base, role: slots[i].role, previous });

  // several sentences: check each where it stands, then the paragraph as a whole
  const out: Finding[] = [];
  let at = 0;
  const done = [...previous];
  parts.forEach((p, k) => {
    // splitSentences squeezes spaces and line breaks, so find the sentence as it stands in the box
    const seg = locate(text, p, at);
    const piece = text.slice(seg.start, seg.end);
    const role: Role = s.state.level < 4 && k === 0 ? slots[i].role : "free";
    for (const f of checkSentence(piece, { ...base, role, previous: done })) out.push(shiftFinding(f, seg.start, piece.length));
    at = seg.end;
    done.push(p);
  });
  if (s.state.level === 4) out.push(...paragraphFindings(parts, slots[i].para, s.task));
  return out;
}

function paragraphFindings(parts: string[], para: string, task: 1 | 2): Finding[] {
  const all = parts.join(" ");
  const f = (id: string, crit: Finding["crit"], question: string, clue: string): Finding => ({ id, crit, start: 0, end: 0, question, clue, directions: [] });
  const out: Finding[] = [];
  if (/^(Body|Details|First half|Second half|One area|The other area)/.test(para) && parts.length < (task === 2 ? 4 : 2))
    out.push(f("thin", "TR", `You stopped after ${parts.length} sentence${parts.length === 1 ? "" : "s"}. What would a curious reader ask next?`, "Claim, reason, result, proof. Which of these is missing?"));
  if (task === 2 && para.startsWith("Body") && !/\b(for example|for instance|such as|in my|a (student|child|worker|family|company|nurse|farmer)|[A-Z][a-z]+ (?:in|has|have|introduced|banned|built))\b/.test(all))
    out.push(f("vague-example", "TR", "Where in this paragraph could I see your idea happening in real life?", "Find the sentence that shows one case. If you can't underline it, it isn't there."));
  if (task === 2 && para === "Introduction" && !/\b(I|my|essay|outweigh|should|because)\b/.test(all)) out.push(f("no-position", "TR", "Underline your answer to the question. Is there anything to underline?", "The introduction has two jobs. One of them is yours alone."));
  if (task === 1 && para === "Overview" && /\d+(\.\d+)?\s*(%|percent|million|thousand)/i.test(all)) out.push(f("overview-figures", "TR", "Could you read those numbers from across the room?", "Big picture here. Where do the exact figures belong?"));
  if (parts.length >= 4 && !/\b(this|these|such|that|it|they|those)\b/i.test(parts.slice(1).join(" "))) out.push(f("no-reference", "CC", "How does each sentence hold on to the one before it?", "Look for words that point back. There are none after your first sentence."));
  return out;
}

/* ---------- what he usually gets wrong ---------- */

/** How often each detector fires on the mistakes already in the log. */
export function habitsFromMistakes(): Record<string, number> {
  const rows = getDb().$client.prepare("SELECT my_answer a, q_type q FROM mistakes WHERE section = 'writing'").all() as { a: string | null; q: string | null }[];
  const n: Record<string, number> = {};
  for (const r of rows) {
    if (!r.a) continue;
    const ids = new Set(checkSentence(r.a, { task: r.q?.startsWith("T1") ? 1 : 2, role: "free", promptText: "" }).map((f) => f.id).filter((id) => !CONTEXT_RULES.has(id)));
    if (/spelling/i.test(r.q ?? "")) ids.add("spelling");
    for (const id of ids) n[id === "their-there" ? "there-their" : id] = (n[id === "their-there" ? "there-their" : id] ?? 0) + 1;
  }
  return n;
}

export function sentenceHistory(): SentenceState[] {
  return listSessions()
    .reverse()
    .flatMap((s) => Object.values(s.state.sentences).filter((x) => x.kept));
}

export interface ProgressRow extends SessionSummary {
  id: number;
  contentId: string;
  date: string;
  level: Level;
}

export function progress(): ProgressRow[] {
  return listSessions()
    .map((s) => ({ id: s.id, contentId: s.contentId, date: s.updatedAt, level: s.state.level, ...summarise(s.state) }))
    .filter((r) => r.sentences > 0)
    .reverse();
}

export function visualText(contentId: string): string | undefined {
  const t = findTask(contentId);
  return t && "data" in t ? describeVisual(t.data) : undefined;
}
