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

export const T1_TYPES = ["line", "bar", "pie", "table", "mixed", "process", "map"] as const;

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
const SimpleVisual = z.discriminatedUnion("kind", [LineData, BarData, PieData, TableData, ProcessData, MapData]);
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
  "speaking-part1.json": z.array(SpeakingP1),
  "speaking-cuecards.json": z.array(CueCard),
  "dictation.json": z.array(DictationItem),
  "official-sources.json": z.array(OfficialSource),
} as const;
