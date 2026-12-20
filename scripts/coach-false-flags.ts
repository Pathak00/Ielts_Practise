// How often does Think mode's live checking flag a sentence in the app's own Band 8-9 model answers?
// Run: npx tsx scripts/coach-false-flags.ts [-v]   Target: under 7% of sentences.
import fs from "fs";
import { checkSentence, splitSentences } from "../lib/coach/rules";
import { liveFindings } from "../lib/coach/suggest";

const lexicon = new Map(fs.readFileSync("lib/coach/words.txt", "utf8").split(/\s+/).filter(Boolean).map((w) => [w, 2] as [string, number]));
const t2 = JSON.parse(fs.readFileSync("content/writing-task2.json", "utf8")) as { prompt: string; modelAnswer?: string }[];

let n = 0, flagged = 0, withFix = 0;
const byRule = new Map<string, string[]>();
for (const t of t2)
  for (const s of splitSentences(t.modelAnswer ?? "")) {
    n++;
    const f = liveFindings(s, checkSentence(s, { task: 2, role: "free", promptText: t.prompt, lexicon }), s.length);
    if (f.length) flagged++;
    if (f.some((x) => x.fixes?.length)) withFix++;
    for (const x of f) byRule.set(x.id, [...(byRule.get(x.id) ?? []), s]);
  }
const pct = (x: number) => `${((100 * x) / n).toFixed(1)}%`;
console.log(`${n} model-answer sentences. Flagged while typing: ${flagged} (${pct(flagged)}). With a suggested replacement: ${withFix} (${pct(withFix)}).`);
for (const [k, v] of [...byRule].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`  ${k}: ${v.length}`);
  if (process.argv.includes("-v")) for (const s of v.slice(0, 3)) console.log(`      ${s}`);
}
