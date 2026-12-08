// Turns Speaking questions typed in from a Cambridge book into session parts. Pure.
import type { SessionPart } from "@/app/speaking/session/SpeakingSession";

const lines = (s: string) => s.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-•*–]|\d+[.)])\s*/, "").trim()).filter(Boolean);
const questions = (s: string) => lines(s).filter((l) => /\?\s*$/.test(l));

/** Part 2 card: first line is the topic; "You should say:" is dropped; a last line starting "and" / "explain" is the closing. */
export function parseCueCard(text: string): { title: string; bullets: string[]; closing: string } | null {
  const ls = lines(text).filter((l) => !/^you should say:?$/i.test(l));
  if (!ls.length) return null;
  const [title, ...rest] = ls;
  const last = rest[rest.length - 1];
  const hasClosing = last !== undefined && /^(and\s+)?explain\b/i.test(last);
  return { title, bullets: hasClosing ? rest.slice(0, -1) : rest, closing: hasClosing ? last : "" };
}

export function parseBookSpeaking(q: { p1: string; p2: string; p3: string }, id: string): SessionPart[] {
  const parts: SessionPart[] = [];
  const p1 = questions(q.p1);
  if (p1.length) {
    const topic = lines(q.p1).find((l) => !/\?\s*$/.test(l));
    parts.push({ part: 1, title: topic ?? "Questions about you", questions: p1, contentId: id });
  }
  const card = parseCueCard(q.p2);
  if (card) parts.push({ part: 2, title: card.title.replace(/^Describe /i, "").replace(/\.$/, ""), questions: [card.title], cue: card, contentId: id });
  const p3 = questions(q.p3);
  if (p3.length) parts.push({ part: 3, title: card ? `Discussion: ${card.title.replace(/^Describe (a|an|the|some) /i, "").replace(/\.$/, "")}` : "Discussion", questions: p3, contentId: id });
  return parts;
}
