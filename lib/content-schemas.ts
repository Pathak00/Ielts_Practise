import { z } from "zod";

/* ---------- Reading ---------- */

export const READING_TYPES = [
  "mcq_single",
  "mcq_multi",
  "tfng",
  "ynng",
  "matching_information",
  "matching_headings",
  "matching_features",
  "matching_sentence_endings",
  "sentence_completion",
  "summary_completion",
  "diagram_label",
  "short_answer",
] as const;
export type ReadingType = (typeof READING_TYPES)[number];

export const READING_TYPE_LABELS: Record<ReadingType, string> = {
  mcq_single: "Multiple choice (one answer)",
  mcq_multi: "Multiple choice (more than one answer)",
  tfng: "True / False / Not Given",
  ynng: "Yes / No / Not Given",
  matching_information: "Matching information",
  matching_headings: "Matching headings",
  matching_features: "Matching features",
  matching_sentence_endings: "Matching sentence endings",
  sentence_completion: "Sentence completion",
  summary_completion: "Summary / note / table / flow-chart completion",
  diagram_label: "Diagram label completion",
  short_answer: "Short-answer questions",
};

/** The 11 official Academic types (both MCQ variants count as "Multiple choice"). */
export const OFFICIAL_TYPE_GROUP: Record<ReadingType, string> = {
  mcq_single: "multiple_choice",
  mcq_multi: "multiple_choice",
  tfng: "tfng",
  ynng: "ynng",
  matching_information: "matching_information",
  matching_headings: "matching_headings",
  matching_features: "matching_features",
  matching_sentence_endings: "matching_sentence_endings",
  sentence_completion: "sentence_completion",
  summary_completion: "summary_completion",
  diagram_label: "diagram_label",
  short_answer: "short_answer",
};

const Option = z.object({ key: z.string().min(1), text: z.string().min(1) });

const ReadingQuestion = z.object({
  n: z.number().int().positive(),
  prompt: z.string(),
  options: z.array(Option).optional(),
  /** Accepted answers. For mcq_multi: the set of correct letters (one mark each). */
  answer: z.array(z.string().min(1)).min(1),
  /** Exact sentence (or clause) copied from the passage that proves the answer. */
  evidence: z.string().min(10),
  explanation: z.string().optional(),
});

const DiagramNode = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  label: z.string(), // "{17}" marks a gap for question 17
});

export const QuestionSet = z.object({
  id: z.string(),
  type: z.enum(READING_TYPES),
  instructions: z.string(),
  wordLimit: z.string().optional(),
  options: z.array(Option).optional(),
  summary: z.object({ title: z.string().optional(), text: z.string() }).optional(),
  diagram: z
    .object({ title: z.string(), nodes: z.array(DiagramNode).min(2), edges: z.array(z.tuple([z.number(), z.number()])) })
    .optional(),
  questions: z.array(ReadingQuestion).min(1),
});
export type QuestionSet = z.infer<typeof QuestionSet>;

export const Passage = z.object({
  id: z.string().regex(/^R\d{2}$/),
  title: z.string(),
  topic: z.string(),
  paragraphs: z.array(z.object({ label: z.string(), text: z.string().min(40) })).min(4),
  questionSets: z.array(QuestionSet).min(1),
});
export type Passage = z.infer<typeof Passage>;

/** A full Academic Reading test: three passages, 40 questions, 60 minutes. */
export const ReadingTestDef = z.object({
  id: z.string().regex(/^RT\d{2}$/),
  title: z.string(),
  passages: z.array(z.string().regex(/^R\d{2}$/)).length(3),
});
export type ReadingTestDef = z.infer<typeof ReadingTestDef>;

/* ---------- Listening (full tests, played with the browser's voices) ---------- */

export const L_TYPES = [
  "form_completion",
  "note_completion",
  "table_completion",
  "sentence_completion",
  "summary_completion",
  "flow_chart",
  "mcq_single",
  "mcq_multi",
  "matching",
  "map_plan_labelling",
  "short_answer",
] as const;
export type LType = (typeof L_TYPES)[number];

const MapItem = z.object({
  label: z.string(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  w: z.number().min(1).max(100),
  h: z.number().min(1).max(100),
  kind: z.enum(["building", "room", "path", "water", "green", "parking", "entrance"]),
});
export const MapDef = z.object({
  title: z.string(),
  items: z.array(MapItem).min(2),
  /** Lettered spots the answers refer to. */
  spots: z.array(z.object({ key: z.string(), x: z.number().min(0).max(100), y: z.number().min(0).max(100) })).min(4),
  /** Where "you are here" is (optional). */
  here: z.object({ x: z.number(), y: z.number(), label: z.string() }).optional(),
});

const LQuestion = z.object({
  n: z.number().int().min(1).max(40),
  prompt: z.string(),
  options: z.array(Option).optional(),
  answer: z.array(z.string().min(1)).min(1),
  /** Words copied exactly from the script where the answer is heard. */
  evidence: z.string().min(6),
  explanation: z.string().optional(),
});

export const LSet = z.object({
  id: z.string(),
  type: z.enum(L_TYPES),
  instructions: z.string(),
  wordLimit: z.string().optional(),
  options: z.array(Option).optional(),
  /** Gap text for form/note/summary completion: "{7}" = gap for Q7. Lines starting "# " are headings, "- " bullets. */
  summary: z.object({ title: z.string().optional(), text: z.string() }).optional(),
  table: z.object({ title: z.string().optional(), columns: z.array(z.string()).min(2), rows: z.array(z.array(z.string())).min(1) }).optional(),
  flow: z.object({ title: z.string().optional(), steps: z.array(z.string()).min(3) }).optional(),
  map: MapDef.optional(),
  questions: z.array(LQuestion).min(1),
});
export type LSet = z.infer<typeof LSet>;

export const ACCENTS = ["GB", "AU", "US", "CA", "NZ", "IE", "IN", "ZA"] as const;
const Speaker = z.object({ id: z.string(), name: z.string(), gender: z.enum(["f", "m"]), accent: z.enum(ACCENTS) });
const Line = z.union([
  z.object({ s: z.string(), t: z.string().min(1) }),
  /** A silent pause (e.g. time to read the questions); optional announcement before it. */
  z.object({ pause: z.number().min(1).max(60), say: z.string().optional() }),
]);

/** A real human recording (public domain or openly licensed), stored in public/listening-audio/. */
export const RealAudio = z.object({
  file: z.string().regex(/^[\w-]+\.mp3$/),
  remote: z.string().url(),
  sourceName: z.string(),
  sourceUrl: z.string().url(),
  license: z.string(),
  /** Natural speed is about 1.15× for slowed learner recordings. */
  speed: z.number().min(0.8).max(1.5).optional(),
});

export const ListeningPart = z.object({
  n: z.number().int().min(1).max(4),
  title: z.string(),
  context: z.string(),
  audio: RealAudio.optional(),
  speakers: z.array(Speaker).min(1),
  script: z.array(Line).min(5),
  questionSets: z.array(LSet).min(1),
});
export type ListeningPart = z.infer<typeof ListeningPart>;

export const ListeningTestDef = z.object({
  id: z.string().regex(/^R?L\d{2}$/),
  title: z.string(),
  /** "real" = human recordings; "tts" = written scripts read by the browser's voices. */
  kind: z.enum(["real", "tts"]).optional(),
  parts: z.array(ListeningPart).length(4),
});
export type ListeningTestDef = z.infer<typeof ListeningTestDef>;

/* ---------- Writing ---------- */

export const T2_TYPES = ["opinion", "discussion", "adv_disadv", "problem_solution", "two_part"] as const;
export const T2_TYPE_LABELS: Record<(typeof T2_TYPES)[number], string> = {
  opinion: "Opinion (agree/disagree)",
  discussion: "Discussion (both views)",
  adv_disadv: "Advantages / disadvantages",
  problem_solution: "Problem / solution",
  two_part: "Two-part question",
};

export const Task2 = z.object({
  id: z.string().regex(/^T2-\d{2}$/),
  type: z.enum(T2_TYPES),
  topic: z.string(),
  prompt: z.string().min(40),
  plan: z.array(z.string()).min(3),
  modelAnswer: z.string().min(1200),
});
export type Task2 = z.infer<typeof Task2>;

// The Academic Task 1 visuals the official test uses: graphs, charts, tables, maps and diagrams.
// "process" = stages in order (manufacturing, production, natural cycles);
// "diagram" = how an object, machine or system works (its parts and what flows between them).
export const T1_TYPES = ["line", "bar", "pie", "table", "mixed", "process", "diagram", "map"] as const;
export const T1_TYPE_LABELS: Record<(typeof T1_TYPES)[number], string> = {
  line: "Line graph",
  bar: "Bar chart",
  pie: "Pie chart",
  table: "Table",
  mixed: "Two charts",
  process: "Process",
  diagram: "How it works",
  map: "Maps",
};

const Series = z.object({ name: z.string(), values: z.array(z.number()) });
const LineData = z.object({ kind: z.literal("line"), xLabels: z.array(z.string()).min(2), unit: z.string(), series: z.array(Series).min(1) });
const BarData = z.object({
  kind: z.literal("bar"),
  categories: z.array(z.string()).min(2),
  unit: z.string(),
  series: z.array(Series).min(1),
  horizontal: z.boolean().optional(),
});
const PieData = z.object({
  kind: z.literal("pie"),
  charts: z.array(z.object({ title: z.string(), slices: z.array(z.object({ label: z.string(), value: z.number() })).min(2) })).min(1),
});
const TableData = z.object({ kind: z.literal("table"), columns: z.array(z.string()).min(2), rows: z.array(z.array(z.string())).min(2) });
const ProcessData = z.object({
  kind: z.literal("process"),
  cyclic: z.boolean(),
  steps: z.array(z.object({ label: z.string(), detail: z.string().optional() })).min(4),
});
// A free-layout diagram: boxes on a grid joined by arrows. Used for "how it works" diagrams
// and for processes that branch or merge (two raw materials joining, a choice of route).
const FlowNode = z.object({
  id: z.string(),
  label: z.string(),
  detail: z.string().optional(),
  col: z.number().int().min(0).max(3),
  row: z.number().int().min(0).max(7),
  shape: z.enum(["step", "input", "output", "part"]).optional(),
});
const FlowData = z.object({
  kind: z.literal("flow"),
  cyclic: z.boolean().optional(),
  nodes: z.array(FlowNode).min(4),
  links: z.array(z.object({ from: z.string(), to: z.string(), label: z.string().optional(), dashed: z.boolean().optional() })).min(3),
  note: z.string().optional(),
});
const MapFeature = z.object({
  label: z.string(),
  kind: z.enum(["building", "road", "park", "water", "field", "car_park", "trees", "sports"]),
  x: z.number(),
  y: z.number(),
  w: z.number(),
  h: z.number(),
});
const MapData = z.object({
  kind: z.literal("map"),
  before: z.object({ title: z.string(), features: z.array(MapFeature).min(2) }),
  after: z.object({ title: z.string(), features: z.array(MapFeature).min(2) }),
});
const SimpleVisual = z.discriminatedUnion("kind", [LineData, BarData, PieData, TableData, ProcessData, FlowData, MapData]);
const MixedData = z.object({ kind: z.literal("mixed"), parts: z.array(SimpleVisual).min(2).max(2) });
export const VisualData = z.union([SimpleVisual, MixedData]);
export type VisualData = z.infer<typeof VisualData>;

export const Task1 = z.object({
  id: z.string().regex(/^T1-\d{2}$/),
  type: z.enum(T1_TYPES),
  title: z.string(),
  prompt: z.string().min(40),
  data: VisualData,
  overview: z.string().min(40),
  keyFeatures: z.array(z.string()).min(3),
});
export type Task1 = z.infer<typeof Task1>;

/** The four official Writing criteria. Task 1 calls the first "Task Achievement", Task 2 "Task Response". */
export const WRITING_CRITERIA = ["ta", "cc", "lr", "gra"] as const;

/**
 * A high-band sample answer to one question in the Task 1 or Task 2 bank (`ref`), so it reuses that
 * question's prompt and visual. A Task 1 sample carries its own `answer`; a Task 2 sample shows the
 * question's `modelAnswer` unless `answer` overrides it.
 */
const SampleNotes = z.array(z.string().min(20)).min(1).max(4);
export const WritingSample = z.object({
  id: z.string().regex(/^WS-\d{2}$/),
  task: z.union([z.literal(1), z.literal(2)]),
  ref: z.string().regex(/^T[12]-\d{2}$/),
  band: z.number().min(8).max(9).multipleOf(0.5),
  answer: z.string().min(800).optional(),
  notes: z.object({ ta: SampleNotes, cc: SampleNotes, lr: SampleNotes, gra: SampleNotes }),
  tip: z.string().min(20),
});
export type WritingSample = z.infer<typeof WritingSample>;

/* ---------- Speaking ---------- */

export const SpeakingP1 = z.object({
  id: z.string().regex(/^P1-\d{2}$/),
  topic: z.string(),
  questions: z.array(z.string()).min(4).max(5),
});
export type SpeakingP1 = z.infer<typeof SpeakingP1>;

export const CueCard = z.object({
  id: z.string().regex(/^CC-\d{2}$/),
  topic: z.string(),
  title: z.string(),
  bullets: z.array(z.string()).min(3).max(4),
  closing: z.string(),
  part3: z.array(z.string()).min(4).max(5),
});
export type CueCard = z.infer<typeof CueCard>;

/* ---------- Listening dictation ---------- */

export const DICTATION_CATEGORIES = ["name", "number", "date", "address", "spelling", "vocab"] as const;
export const DictationItem = z.object({
  id: z.string().regex(/^D\d{3}$/),
  category: z.enum(DICTATION_CATEGORIES),
  say: z.string(),
  answer: z.string(),
  acceptable: z.array(z.string()).optional(),
});
export type DictationItem = z.infer<typeof DictationItem>;

/* ---------- Vocabulary ---------- */

export const VOCAB_TOPICS = [
  "education",
  "technology",
  "environment",
  "health",
  "work",
  "urbanisation",
  "crime",
  "globalisation",
  "media",
  "government_spending",
  "task1_trends",
  "linking",
] as const;
export const VocabItem = z.object({
  id: z.string(),
  word: z.string(),
  meaning: z.string(),
  collocations: z.array(z.string()).min(1),
  example: z.string().min(15),
  topic: z.enum(VOCAB_TOPICS),
});
export type VocabItem = z.infer<typeof VocabItem>;

/* ---------- Official sources (link-outs only) ---------- */

export const OfficialSource = z.object({
  id: z.string(),
  name: z.string(),
  url: z.string().url().optional(),
  body: z.enum(["bc", "idp", "any"]),
  kind: z.enum(["link", "book"]),
  sections: z.array(z.enum(["listening", "reading", "writing", "speaking"])),
  tests: z.array(z.string()).optional(),
  note: z.string().optional(),
});
export type OfficialSource = z.infer<typeof OfficialSource>;

/** File → schema registry used by validate-content and the loaders. */
export const CONTENT_FILES = {
  "writing-task2.json": z.array(Task2),
  "writing-task1.json": z.array(Task1),
  "writing-samples.json": z.array(WritingSample),
  "speaking-part1.json": z.array(SpeakingP1),
  "speaking-cuecards.json": z.array(CueCard),
  "dictation.json": z.array(DictationItem),
  "official-sources.json": z.array(OfficialSource),
  "reading-tests.json": z.array(ReadingTestDef),
} as const;
