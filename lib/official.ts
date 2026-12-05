// Shared constants for official L/R entry. Pure.

export const LISTENING_TYPES = [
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
  "diagram_label",
  "short_answer",
] as const;

export const LISTENING_TYPE_LABELS: Record<string, string> = {
  form_completion: "Form completion",
  note_completion: "Note completion",
  table_completion: "Table completion",
  sentence_completion: "Sentence completion",
  summary_completion: "Summary completion",
  flow_chart: "Flow-chart completion",
  mcq_single: "Multiple choice (one)",
  mcq_multi: "Multiple choice (more than one)",
  matching: "Matching",
  map_plan_labelling: "Map / plan labelling",
  diagram_label: "Diagram labelling",
  short_answer: "Short answer",
};

export const ERROR_REASONS = ["spelling", "plural", "distractor", "missed it", "word limit", "misread question", "paraphrase", "time", "other"] as const;

export function typeLabel(section: string, t: string, readingLabels: Record<string, string>): string {
  return (section === "listening" ? LISTENING_TYPE_LABELS[t] : readingLabels[t]) ?? t.replace(/_/g, " ");
}
