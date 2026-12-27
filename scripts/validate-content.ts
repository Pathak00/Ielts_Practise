/* Validates every content file against its schema, writes JSON Schemas to content/schemas/,
   and checks that every Reading evidence sentence actually appears in its passage. */
import fs from "fs";
import path from "path";
import { z } from "zod";
import { CONTENT_FILES, ListeningTestDef, Passage, VocabItem, READING_TYPES, OFFICIAL_TYPE_GROUP, T2_TYPES, T1_TYPES, type ReadingType } from "../lib/content-schemas";

const ROOT = path.join(process.cwd(), "content");
const errors: string[] = [];
const warnings: string[] = [];
const strict = process.argv.includes("--strict"); // enforce final content-bank amounts

function load(p: string) {
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

function check<T>(label: string, schema: z.ZodType<T>, data: unknown): T | null {
  const r = schema.safeParse(data);
  if (!r.success) {
    for (const i of r.error.issues.slice(0, 10)) errors.push(`${label}: ${i.path.join(".")} — ${i.message}`);
    return null;
  }
  return r.data;
}

const norm = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();

// 1. JSON Schemas
fs.mkdirSync(path.join(ROOT, "schemas"), { recursive: true });
const allSchemas: Record<string, z.ZodType> = {
  ...Object.fromEntries(Object.entries(CONTENT_FILES).map(([f, s]) => [f.replace(".json", ""), s])),
  "reading-passage": Passage,
  "listening-test": ListeningTestDef,
  "vocab-items": z.array(VocabItem),
};
for (const [name, s] of Object.entries(allSchemas)) {
  fs.writeFileSync(path.join(ROOT, "schemas", `${name}.schema.json`), JSON.stringify(z.toJSONSchema(s, { io: "input", unrepresentable: "any" }), null, 2));
}

// 2. Flat files
const counts: Record<string, number> = {};
for (const [file, schema] of Object.entries(CONTENT_FILES)) {
  const p = path.join(ROOT, file);
  if (!fs.existsSync(p)) {
    errors.push(`${file}: missing`);
    continue;
  }
  const data = check(file, schema as z.ZodType<unknown[]>, load(p));
  if (data) {
    counts[file] = data.length;
    const ids = (data as { id: string }[]).map((d) => d.id);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (dup.length) errors.push(`${file}: duplicate ids ${dup.join(", ")}`);
  }
}

// Writing extra checks
const t2 = fs.existsSync(path.join(ROOT, "writing-task2.json")) ? (load(path.join(ROOT, "writing-task2.json")) as { id: string; type: string; modelAnswer: string }[]) : [];
for (const t of t2) {
  const wc = t.modelAnswer.trim().split(/\s+/).length;
  if (wc < 250) errors.push(`writing-task2 ${t.id}: model answer only ${wc} words`);
}
const t1 = fs.existsSync(path.join(ROOT, "writing-task1.json")) ? (load(path.join(ROOT, "writing-task1.json")) as { id: string; type: string; data: { kind: string } }[]) : [];
// A process may be drawn as a simple chain ("process") or, when it branches, as a "flow"; a "how it works" diagram is always a flow.
const T1_KINDS: Record<string, string[]> = { process: ["process", "flow"], diagram: ["flow"] };
for (const t of t1) {
  if (!(T1_KINDS[t.type] ?? [t.type]).includes(t.data.kind)) errors.push(`writing-task1 ${t.id}: type ${t.type} ≠ data.kind ${t.data.kind}`);
  const f = t.data as { kind: string; nodes?: { id: string; col: number; row: number }[]; links?: { from: string; to: string }[] };
  if (f.kind === "flow") {
    const ids = new Set(f.nodes!.map((n) => n.id));
    if (ids.size !== f.nodes!.length) errors.push(`writing-task1 ${t.id}: duplicate flow node ids`);
    const cells = f.nodes!.map((n) => `${n.col},${n.row}`);
    if (new Set(cells).size !== cells.length) errors.push(`writing-task1 ${t.id}: two flow nodes share a grid cell`);
    for (const l of f.links!) if (!ids.has(l.from) || !ids.has(l.to)) errors.push(`writing-task1 ${t.id}: link ${l.from}→${l.to} names a missing node`);
    for (const n of f.nodes!) if (!f.links!.some((l) => l.from === n.id || l.to === n.id)) errors.push(`writing-task1 ${t.id}: node ${n.id} is not connected`);
  }
}

// High-band samples: each points at a real question of the right task, meets the word count,
// uses British spelling, and together they cover every official Task 1 and Task 2 type.
const samplesPath = path.join(ROOT, "writing-samples.json");
const samples = fs.existsSync(samplesPath) ? (load(samplesPath) as { id: string; task: 1 | 2; ref: string; answer?: string }[]) : [];
const US_SPELLING = /\b(color|favor|behavior|center|labor|neighbor|organiz\w*|realiz\w*|recogniz\w*|analyz\w*|prioritiz\w*|traveled|traveling|defense|percent)\b/i;
const sampleTypes: Record<number, Set<string>> = { 1: new Set(), 2: new Set() };
for (const s of samples) {
  if (!s.ref.startsWith(`T${s.task}-`)) errors.push(`writing-samples ${s.id}: task ${s.task} but ref ${s.ref}`);
  const q = s.task === 1 ? t1.find((t) => t.id === s.ref) : t2.find((t) => t.id === s.ref);
  if (!q) {
    errors.push(`writing-samples ${s.id}: question ${s.ref} not found`);
    continue;
  }
  sampleTypes[s.task].add(q.type);
  const text = s.answer ?? (s.task === 2 ? (q as (typeof t2)[number]).modelAnswer : undefined);
  if (!text) {
    errors.push(`writing-samples ${s.id}: a Task 1 sample needs its own answer`);
    continue;
  }
  const wc = text.trim().split(/\s+/).length;
  const min = s.task === 1 ? 150 : 250;
  if (wc < min) errors.push(`writing-samples ${s.id}: only ${wc} words (Task ${s.task} needs ${min}+)`);
  const us = text.match(US_SPELLING);
  if (us) errors.push(`writing-samples ${s.id}: American spelling "${us[0]}"`);
  if (/this essay will|in this essay i will/i.test(text)) errors.push(`writing-samples ${s.id}: memorised template phrase`);
}
if (samples.length) {
  for (const ty of T1_TYPES) if (!sampleTypes[1].has(ty)) errors.push(`writing-samples: no Task 1 sample of type ${ty}`);
  for (const ty of T2_TYPES) if (!sampleTypes[2].has(ty)) errors.push(`writing-samples: no Task 2 sample of type ${ty}`);
}

// Speaking: cue-card ids unique already; P1 ok.

// 3. Reading passages
const readingDir = path.join(ROOT, "reading");
const typeSets: Record<string, number> = {};
let passages = 0;
if (fs.existsSync(readingDir)) {
  for (const f of fs.readdirSync(readingDir).filter((x) => x.endsWith(".json")).sort()) {
    const p = check(`reading/${f}`, Passage, load(path.join(readingDir, f)));
    if (!p) continue;
    passages++;
    if (`${p.id}.json` !== f) errors.push(`reading/${f}: id ${p.id} doesn't match filename`);
    const full = norm(p.paragraphs.map((x) => x.text).join(" "));
    const words = p.paragraphs.map((x) => x.text).join(" ").split(/\s+/).length;
    if (words < 700 || words > 1000) (strict ? errors : warnings).push(`reading/${f}: ${words} words (target 750–900)`);
    const qnums = new Set<number>();
    for (const set of p.questionSets) {
      typeSets[set.type] = (typeSets[set.type] ?? 0) + 1;
      if (["matching_headings", "matching_features", "matching_sentence_endings", "matching_information"].includes(set.type) && set.type !== "matching_information" && !set.options)
        errors.push(`reading/${f} ${set.id}: ${set.type} needs an options list`);
      if (set.type === "summary_completion" && !set.summary) errors.push(`reading/${f} ${set.id}: summary_completion needs summary text`);
      if (set.type === "diagram_label" && !set.diagram) errors.push(`reading/${f} ${set.id}: diagram_label needs diagram`);
      if (set.type === "mcq_single") for (const q of set.questions) if (!q.options?.length) errors.push(`reading/${f} ${set.id} Q${q.n}: mcq_single needs options`);
      const optionKeys = new Set((set.options ?? []).map((o) => o.key));
      for (const q of set.questions) {
        if (qnums.has(q.n)) errors.push(`reading/${f}: duplicate question number ${q.n}`);
        qnums.add(q.n);
        if (!full.includes(norm(q.evidence))) errors.push(`reading/${f} Q${q.n}: evidence not found in passage → "${q.evidence.slice(0, 80)}…"`);
        if (set.type === "tfng" && !q.answer.every((a) => ["TRUE", "FALSE", "NOT GIVEN"].includes(a))) errors.push(`reading/${f} Q${q.n}: TFNG answer must be TRUE/FALSE/NOT GIVEN`);
        if (set.type === "ynng" && !q.answer.every((a) => ["YES", "NO", "NOT GIVEN"].includes(a))) errors.push(`reading/${f} Q${q.n}: YNNG answer must be YES/NO/NOT GIVEN`);
        if (optionKeys.size && ["matching_headings", "matching_features", "matching_sentence_endings", "mcq_multi"].includes(set.type))
          for (const a of q.answer) if (!optionKeys.has(a)) errors.push(`reading/${f} Q${q.n}: answer ${a} not among options`);
        if (set.type === "matching_information" && !q.answer.every((a) => p.paragraphs.some((x) => x.label === a))) errors.push(`reading/${f} Q${q.n}: paragraph ${q.answer} doesn't exist`);
        if (set.type === "mcq_single" && q.options && !q.answer.every((a) => q.options!.some((o) => o.key === a))) errors.push(`reading/${f} Q${q.n}: answer not among options`);
        if (set.summary && ["summary_completion"].includes(set.type) && !set.summary.text.includes(`{${q.n}}`)) errors.push(`reading/${f} Q${q.n}: gap {${q.n}} missing in summary text`);
        if (set.diagram && !set.diagram.nodes.some((nd) => nd.label.includes(`{${q.n}}`))) errors.push(`reading/${f} Q${q.n}: gap {${q.n}} missing in diagram`);
        if (set.wordLimit && ["sentence_completion", "summary_completion", "diagram_label", "short_answer"].includes(set.type) && !(set.options && set.options.length)) {
          const m = set.wordLimit.toUpperCase().match(/NO MORE THAN (ONE|TWO|THREE)/);
          const lim = m ? { ONE: 1, TWO: 2, THREE: 3 }[m[1] as "ONE"] : 99;
          for (const a of q.answer) if (a.replace(/\([^)]*\)/g, "").trim().split(/\s+/).length > lim + (/NUMBER/.test(set.wordLimit.toUpperCase()) ? 1 : 0)) errors.push(`reading/${f} Q${q.n}: answer "${a}" exceeds word limit`);
          for (const a of q.answer) if (!full.includes(norm(a.replace(/[()]/g, "")).split(" / ")[0]) && !/^\d/.test(a)) warnings.push(`reading/${f} Q${q.n}: answer "${a}" not found verbatim in passage`);
        }
      }
    }
  }
}

// 3b. Full reading tests reference real passages
const rtests = fs.existsSync(path.join(ROOT, "reading-tests.json")) ? (load(path.join(ROOT, "reading-tests.json")) as { id: string; passages: string[] }[]) : [];
for (const t of rtests) for (const id of t.passages) if (!fs.existsSync(path.join(readingDir, `${id}.json`))) errors.push(`reading-tests ${t.id}: passage ${id} missing`);

// 3c. Listening tests
const listenDir = path.join(ROOT, "listening");
let listeningTests = 0;
const lTypes: Record<string, number> = {};
if (fs.existsSync(listenDir)) {
  for (const f of fs.readdirSync(listenDir).filter((x) => x.endsWith(".json")).sort()) {
    const t = check(`listening/${f}`, ListeningTestDef, load(path.join(listenDir, f)));
    if (!t) continue;
    listeningTests++;
    if (`${t.id}.json` !== f) errors.push(`listening/${f}: id ${t.id} doesn't match filename`);
    const nums: number[] = [];
    t.parts.forEach((part, pi) => {
      if (part.n !== pi + 1) errors.push(`listening/${f}: part ${pi + 1} has n=${part.n}`);
      const ids = new Set(part.speakers.map((s) => s.id));
      const lines = part.script.filter((l): l is { s: string; t: string } => "s" in l);
      for (const l of lines) if (!ids.has(l.s)) errors.push(`listening/${f} P${part.n}: unknown speaker ${l.s}`);
      const words = lines.map((l) => l.t).join(" ").split(/\s+/).length;
      if (words < 350) warnings.push(`listening/${f} P${part.n}: script only ${words} words`);
      for (const set of part.questionSets) {
        lTypes[set.type] = (lTypes[set.type] ?? 0) + 1;
        const optionKeys = new Set([...(set.options ?? []).map((o) => o.key), ...(set.map?.spots ?? []).map((s) => s.key)]);
        const gapText = [set.summary?.text ?? "", ...(set.table?.rows.flat() ?? []), ...(set.flow?.steps ?? [])].join(" ");
        if (["form_completion", "note_completion", "summary_completion"].includes(set.type) && !set.summary) errors.push(`listening/${f} ${set.id}: needs summary text`);
        if (set.type === "table_completion" && !set.table) errors.push(`listening/${f} ${set.id}: needs table`);
        if (set.type === "flow_chart" && !set.flow) errors.push(`listening/${f} ${set.id}: needs flow`);
        if (set.type === "map_plan_labelling" && !set.map) errors.push(`listening/${f} ${set.id}: needs map`);
        if (set.type === "matching" && !set.options) errors.push(`listening/${f} ${set.id}: matching needs options`);
        for (const q of set.questions) {
          const span = set.type === "mcq_multi" ? q.answer.length : 1;
          for (let i = 0; i < span; i++) nums.push(q.n + i);
          const inLine = lines.some((l) => norm(l.t).includes(norm(q.evidence)));
          if (!inLine) errors.push(`listening/${f} Q${q.n}: evidence not found in one script line → "${q.evidence.slice(0, 70)}"`);
          if (["form_completion", "note_completion", "summary_completion", "table_completion", "flow_chart"].includes(set.type) && !gapText.includes(`{${q.n}}`)) errors.push(`listening/${f} Q${q.n}: gap {${q.n}} missing`);
          if (["mcq_single", "mcq_multi"].includes(set.type)) {
            const keys = new Set((q.options ?? set.options ?? []).map((o) => o.key));
            if (!keys.size) errors.push(`listening/${f} Q${q.n}: needs options`);
            for (const a of q.answer) if (!keys.has(a)) errors.push(`listening/${f} Q${q.n}: answer ${a} not an option`);
          }
          if (["matching", "map_plan_labelling"].includes(set.type)) for (const a of q.answer) if (!optionKeys.has(a)) errors.push(`listening/${f} Q${q.n}: answer ${a} not an option`);
          if (set.wordLimit && !(set.options && set.options.length && set.type !== "map_plan_labelling")) {
            const wl = set.wordLimit.toUpperCase();
            const m = wl.match(/(ONE|TWO|THREE) WORDS?/);
            const lim = (m ? { ONE: 1, TWO: 2, THREE: 3 }[m[1] as "ONE"] : 99) + (/NUMBER/.test(wl) ? 1 : 0);
            for (const a of q.answer) for (const alt of a.split(" / ")) if (alt.replace(/\([^)]*\)/g, "").trim().split(/\s+/).length > lim && !/^[\d\s]+$/.test(alt)) errors.push(`listening/${f} Q${q.n}: answer "${alt}" exceeds word limit`);
            const heard = norm(lines.map((l) => l.t).join(" "));
            if (!q.answer.some((a) => heard.includes(norm(a.replace(/[()]/g, "")))) && !/\d/.test(q.answer[0])) warnings.push(`listening/${f} Q${q.n}: answer "${q.answer[0]}" not said verbatim`);
          }
        }
      }
    });
    const sorted = [...nums].sort((a, b) => a - b);
    if (sorted.length !== 40 || sorted.some((n, i) => n !== i + 1)) errors.push(`listening/${f}: questions must be numbered 1–40 exactly once (got ${sorted.length})`);
  }
}

// 4. Vocab
const vocabDir = path.join(ROOT, "vocab");
let vocabCount = 0;
const vocabIds = new Set<string>();
const vocabByTopic: Record<string, number> = {};
if (fs.existsSync(vocabDir)) {
  for (const f of fs.readdirSync(vocabDir).filter((x) => x.endsWith(".json"))) {
    const items = check(`vocab/${f}`, z.array(VocabItem), load(path.join(vocabDir, f)));
    if (!items) continue;
    for (const v of items) {
      if (vocabIds.has(v.id)) errors.push(`vocab/${f}: duplicate id ${v.id}`);
      vocabIds.add(v.id);
      vocabByTopic[v.topic] = (vocabByTopic[v.topic] ?? 0) + 1;
    }
    vocabCount += items.length;
  }
}

// 5. Coverage report
const grouped: Record<string, number> = {};
for (const t of READING_TYPES) grouped[OFFICIAL_TYPE_GROUP[t as ReadingType]] = (grouped[OFFICIAL_TYPE_GROUP[t as ReadingType]] ?? 0) + (typeSets[t] ?? 0);
const t2ByType = Object.fromEntries(T2_TYPES.map((k) => [k, t2.filter((t) => t.type === k).length]));
const t1ByType = Object.fromEntries(T1_TYPES.map((k) => [k, t1.filter((t) => t.type === k).length]));

const targets: [string, number, number][] = [
  ["Writing Task 2 prompts", counts["writing-task2.json"] ?? 0, 30],
  ["Writing Task 1 visuals", counts["writing-task1.json"] ?? 0, 21],
  ["Writing high-band samples", counts["writing-samples.json"] ?? 0, 13],
  ["Reading passages", passages, 25],
  ["Full Reading tests", rtests.length, 8],
  ["Listening tests", listeningTests, 8],
  ["Speaking Part 1 topics", counts["speaking-part1.json"] ?? 0, 30],
  ["Speaking cue cards", counts["speaking-cuecards.json"] ?? 0, 40],
  ["Dictation items", counts["dictation.json"] ?? 0, 200],
  ["Vocabulary items", vocabCount, 400],
];
console.log("\nContent bank:");
for (const [n, have, want] of targets) {
  console.log(`  ${have >= want ? "✓" : "…"} ${n}: ${have}/${want}`);
  if (strict && have < want * 0.95) errors.push(`${n}: ${have} < target ${want}`);
}
console.log("  Task 2 by type:", JSON.stringify(t2ByType));
console.log("  Task 1 by type:", JSON.stringify(t1ByType));
console.log("  Reading sets per official type:", JSON.stringify(grouped));
console.log("  Listening sets by type:", JSON.stringify(lTypes));
console.log("  Vocab by topic:", JSON.stringify(vocabByTopic));
if (strict) for (const [g, n] of Object.entries(grouped)) if (n < 6) errors.push(`Reading type ${g}: only ${n} sets (need ≥ 6)`);

for (const w of warnings) console.warn("  ⚠ " + w);
if (errors.length) {
  console.error(`\n✗ ${errors.length} error(s):`);
  for (const e of errors) console.error("  - " + e);
  process.exit(1);
}
console.log(`\n✓ All content valid${strict ? " (strict: full content-bank targets met)" : ""}. JSON Schemas written to content/schemas/.`);
