// Answer normalisation and matching for Reading/Listening/dictation. Pure.

export function normalizeAnswer(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[.,;:!?"]+$/g, "")
    .replace(/^[.,;:!?"]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

const TFNG: Record<string, string> = { t: "true", f: "false", ng: "not given", y: "yes", n: "no", "not-given": "not given", notgiven: "not given" };

/** Expand an answer-key entry into acceptable variants: "a/b" alternatives and "(optional) words". */
export function expandKey(key: string): string[] {
  const alts = key.split(/\s*\/\s*|\s+OR\s+/i);
  const out = new Set<string>();
  for (const alt of alts) {
    const withOpt = alt.replace(/[()]/g, "");
    const withoutOpt = alt.replace(/\([^)]*\)/g, "");
    out.add(normalizeAnswer(withOpt));
    out.add(normalizeAnswer(withoutOpt));
  }
  return [...out].filter(Boolean);
}

export function isCorrect(given: string, accepted: string[]): boolean {
  let g = normalizeAnswer(given);
  if (!g) return false;
  g = TFNG[g] ?? g;
  const variants = accepted.flatMap(expandKey).map((v) => TFNG[v] ?? v);
  if (variants.includes(g)) return true;
  // numbers: "1,500" vs "1500"; times "9.30" vs "9:30"
  const num = (x: string) => x.replace(/(\d),(\d{3})/g, "$1$2").replace(/(\d)[.:](\d{2})\b/g, "$1:$2");
  return variants.some((v) => num(v) === num(g));
}

/** mcq_multi scoring: one mark per correct letter chosen (no credit beyond the number required). */
export function scoreMulti(chosen: string[], correct: string[]): number {
  const c = new Set(correct.map((x) => x.toUpperCase()));
  return chosen.slice(0, correct.length).filter((x) => c.has(x.toUpperCase())).length;
}

/** Parse "1 river\n2. 25 / twenty-five\n3) B" style text into {n: answer}. Lines without a number are numbered sequentially. */
export function parseNumberedList(text: string, start = 1): Record<number, string> {
  const out: Record<number, string> = {};
  let next = start;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = line.match(/^(\d{1,2})\s*[.)\-:]?\s+(.*)$/);
    if (m) {
      out[Number(m[1])] = m[2].trim();
      next = Number(m[1]) + 1;
    } else {
      out[next++] = line;
    }
  }
  return out;
}

export function wordCountOk(answer: string, limit?: string): boolean {
  if (!limit) return true;
  const m = limit.toUpperCase().match(/NO MORE THAN (ONE|TWO|THREE|FOUR)/);
  if (!m) return true;
  const n = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4 }[m[1] as "ONE"];
  const words = answer.trim().split(/\s+/).filter(Boolean);
  return words.length <= n + (/AND\/OR A NUMBER/.test(limit.toUpperCase()) ? 1 : 0);
}
