// Cambridge IELTS Reading wording: question-group headings and instructions as printed in the books,
// generated from the set itself so the numbers are always right (also after renumbering in a full test). Pure.
import type { ClientSet } from "./qsets";

/** One instruction line. `**x**` marks bold, as in the book. `rows` = the TRUE/FALSE/NOT GIVEN key. */
export type InstrLine = { text: string } | { rows: [string, string][] };

export interface CamCtx {
  /** Reading Passage number, 1–3. */
  passageNo: number;
  /** Paragraph letters of the passage, e.g. A–G. */
  paraLabels: string[];
  /** Computer-delivered test: no answer sheet, so the "in boxes … on your answer sheet" wording is dropped. */
  computer?: boolean;
}

const NUM_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const UPPER_WORDS = NUM_WORDS.map((w) => w.toUpperCase());

/** "1–5", or "12 and 13" for two numbers, as the books write them. */
export function qRange(a: number, b: number) {
  return a === b ? `${a}` : b === a + 1 ? `${a} and ${b}` : `${a}–${b}`;
}

/** "A, B or C" for up to four letters, otherwise "A–G". */
export function letterList(keys: string[]) {
  if (keys.length <= 4) return keys.length === 1 ? keys[0] : `${keys.slice(0, -1).join(", ")} or ${keys[keys.length - 1]}`;
  return `${keys[0]}–${keys[keys.length - 1]}`;
}

const capital = (s: string) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());

/** "Questions 1–5" heading for a group. */
export function groupHeading(first: number, last: number) {
  return first === last ? `Question ${first}` : `Questions ${qRange(first, last)}`;
}

/** Title of the boxed list for matching types ("List of Headings", "List of People"…). */
export function listTitle(set: ClientSet): string | null {
  if (set.type === "matching_headings") return "List of Headings";
  if (set.type === "matching_features") {
    const m = set.instructions.match(/the list of (.+?) below/i);
    return m ? `List of ${capital(m[1])}` : null;
  }
  return null;
}

function paragraphsPhrase(ctx: CamCtx, passageNo: number) {
  const n = ctx.paraLabels.length;
  return `Reading Passage ${passageNo} has ${NUM_WORDS[n] ?? n} paragraphs, **${ctx.paraLabels[0]}–${ctx.paraLabels[n - 1]}**.`;
}

/** Choose / Write lines for gap-fill types. */
function wordLimitLines(set: ClientSet, a: number, b: number): InstrLine[] {
  const wl = set.wordLimit ?? set.instructions.match(/Choose (.+?) from the passage/)?.[1];
  return [
    ...(wl ? [{ text: `Choose **${wl}** from the passage for each answer.` }] : []),
    { text: `Write your answers in boxes ${qRange(a, b)} on your answer sheet.` },
  ];
}

/**
 * Instruction lines for one question group, worded as in Cambridge IELTS Academic Reading.
 * `a`–`b` are the first and last question numbers of the group.
 */
export function cambridgeInstructions(set: ClientSet, a: number, b: number, ctx: CamCtx): InstrLine[] {
  const lines = paperInstructions(set, a, b, ctx);
  return ctx.computer ? computerWording(lines) : lines;
}

/** On screen there is no answer sheet: answers go straight into the boxes next to each question. */
export function computerWording(lines: InstrLine[]): InstrLine[] {
  const out: InstrLine[] = [];
  for (const l of lines) {
    if (!("text" in l)) {
      out.push(l);
      continue;
    }
    const t = l.text
      .replace(/^Write your answers in boxes [^.]+ on your answer sheet\.$/, "")
      .replace(/^In boxes [^,]+ on your answer sheet, write$/, "Write")
      .replace(/,?\s*in boxes [^.,]+? on your answer sheet/g, "");
    if (!t || /^Write the correct letters?\.$/.test(t)) continue;
    out.push({ text: t });
  }
  return out;
}

function paperInstructions(set: ClientSet, a: number, b: number, ctx: CamCtx): InstrLine[] {
  const P = ctx.passageNo;
  const boxes = `in boxes ${qRange(a, b)} on your answer sheet`;
  const nb = /more than once/i.test(set.instructions) ? [{ text: "**NB** You may use any letter more than once." }] : [];
  const keys = (set.options ?? []).map((o) => o.key);

  switch (set.type) {
    case "tfng":
      return [
        { text: `Do the following statements agree with the information given in Reading Passage ${P}?` },
        { text: `In boxes ${qRange(a, b)} on your answer sheet, write` },
        { rows: [["TRUE", "if the statement agrees with the information"], ["FALSE", "if the statement contradicts the information"], ["NOT GIVEN", "if there is no information on this"]] },
      ];
    case "ynng":
      return [
        { text: `Do the following statements agree with the claims of the writer in Reading Passage ${P}?` },
        { text: `In boxes ${qRange(a, b)} on your answer sheet, write` },
        { rows: [["YES", "if the statement agrees with the claims of the writer"], ["NO", "if the statement contradicts the claims of the writer"], ["NOT GIVEN", "if it is impossible to say what the writer thinks about this"]] },
      ];
    case "matching_headings": {
      const paras = set.questions.map((q) => q.prompt.match(/Paragraph\s+([A-Z])/i)?.[1]).filter(Boolean) as string[];
      const all = paras.length === ctx.paraLabels.length;
      const idx = paras.map((p) => ctx.paraLabels.indexOf(p));
      const contiguous = idx.every((x, i) => i === 0 || x === idx[i - 1] + 1);
      const which = all ? "each paragraph" : contiguous && paras.length > 1 ? `paragraphs **${paras[0]}–${paras[paras.length - 1]}**` : `paragraphs **${paras.join(", ")}**`;
      return [
        { text: paragraphsPhrase(ctx, P) },
        { text: `Choose the correct heading for ${which} from the list of headings below.` },
        { text: `Write the correct number, **${keys[0]}–${keys[keys.length - 1]}**, ${boxes}.` },
      ];
    }
    case "matching_information":
      return [
        { text: paragraphsPhrase(ctx, P) },
        { text: "Which paragraph contains the following information?" },
        { text: `Write the correct letter, **${letterList(ctx.paraLabels)}**, ${boxes}.` },
        ...nb,
      ];
    case "matching_features": {
      const m = set.instructions.match(/Look at the following (.+?) and the list of (.+?) below\.\s*Match each (.+?) with the correct (.+?),/i);
      const items = (m?.[1] ?? "statements").replace(/\s*\(Questions[^)]*\)/, "");
      const list = m?.[2] ?? "options";
      const item = m?.[3] ?? "statement";
      const one = m?.[4] ?? "option";
      return [
        { text: `Look at the following ${items} (Questions ${qRange(a, b)}) and the list of ${list} below.` },
        { text: `Match each ${item} with the correct ${one}, **${letterList(keys)}**.` },
        { text: `Write the correct letter, **${letterList(keys)}**, ${boxes}.` },
        ...nb,
      ];
    }
    case "matching_sentence_endings":
      return [
        { text: `Complete each sentence with the correct ending, **${letterList(keys)}**, below.` },
        { text: `Write the correct letter, **${letterList(keys)}**, ${boxes}.` },
      ];
    case "mcq_single":
      return [{ text: "Choose the correct letter, **A, B, C** or **D**." }, { text: `Write the correct letter ${boxes}.` }];
    case "mcq_multi": {
      const q = set.questions[0];
      const n = q.selectCount ?? 2;
      const opts = (q.options ?? set.options ?? []).map((o) => o.key);
      return [{ text: `Choose **${UPPER_WORDS[n] ?? n}** letters, **${letterList(opts)}**.` }, { text: `Write the correct letters ${boxes}.` }];
    }
    case "summary_completion": {
      // Notes (bulleted lines) are "Complete the notes below." in the books.
      const what = /(^|\n)(- |# )/.test(set.summary?.text ?? "") ? "notes" : "summary";
      if (keys.length)
        return [
          { text: `Complete the ${what} using the list of words, **${letterList(keys)}**, below.` },
          { text: `Write the correct letter, **${letterList(keys)}**, ${boxes}.` },
        ];
      return [{ text: `Complete the ${what} below.` }, ...wordLimitLines(set, a, b)];
    }
    case "sentence_completion":
      return [{ text: "Complete the sentences below." }, ...wordLimitLines(set, a, b)];
    case "short_answer":
      return [{ text: "Answer the questions below." }, ...wordLimitLines(set, a, b)];
    case "diagram_label":
      return [{ text: "Label the diagram below." }, ...wordLimitLines(set, a, b)];
    default:
      return [{ text: set.instructions }];
  }
}

/** Range of questions a passage covers and the book's "You should spend about 20 minutes…" line. */
export function passageIntro(passageNo: number, first: number, last: number) {
  return `You should spend about 20 minutes on **Questions ${qRange(first, last)}**, which are based on Reading Passage ${passageNo} below.`;
}
