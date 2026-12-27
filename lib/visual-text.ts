import type { VisualData } from "./content-schemas";

// What the candidate can see, so the marker does not hold them to figures they never had.
// Must match components/charts.tsx: line and vertical bar charts print no values (read off the axis);
// horizontal bars, pies and tables print every value.
const READ_OFF =
  "[The candidate sees NO numbers on this chart, only axis gridlines: they must estimate every value by eye. The figures below are the exact underlying data, which the candidate did not see.]";
const PRINTED = "[Every value below is printed on the visual, so the candidate can quote it exactly.]";

/** Plain-text rendering of a Task 1 visual, so a text-only marker can check data accuracy. */
export function describeVisual(d: VisualData): string {
  switch (d.kind) {
    case "line":
      return `Line graph (${d.unit}). ${READ_OFF}\nX axis: ${d.xLabels.join(", ")}.\n` + d.series.map((s) => `${s.name}: ${s.values.join(", ")}`).join("\n");
    case "bar":
      return (
        `Bar chart (${d.unit}). ${d.horizontal ? PRINTED : READ_OFF}\nCategories: ${d.categories.join(", ")}.\n` +
        d.series.map((s) => `${s.name}: ${s.values.map((v, i) => `${d.categories[i]} ${v}`).join("; ")}`).join("\n")
      );
    case "pie":
      return `${PRINTED}\n` + d.charts.map((c) => `Pie "${c.title}": ${c.slices.map((s) => `${s.label} ${s.value}%`).join(", ")}`).join("\n");
    case "table":
      return `Table. ${PRINTED}\n${d.columns.join(" | ")}\n${d.rows.map((r) => r.join(" | ")).join("\n")}`;
    case "process":
      return `Process diagram (${d.cyclic ? "cyclical" : "linear"}):\n${d.steps.map((s, i) => `${i + 1}. ${s.label}${s.detail ? ` — ${s.detail}` : ""}`).join("\n")}`;
    case "flow": {
      const name = new Map(d.nodes.map((n) => [n.id, n.label]));
      return (
        `Diagram (${d.cyclic ? "cyclical" : "with labelled parts and arrows"}). [Every label below is printed on the diagram.]\n` +
        `Parts / stages:\n${d.nodes.map((n) => `- ${n.label}${n.detail ? ` — ${n.detail}` : ""}${n.shape === "input" ? " (input)" : n.shape === "output" ? " (output)" : ""}`).join("\n")}\n` +
        `Arrows:\n${d.links.map((l) => `- ${name.get(l.from)} → ${name.get(l.to)}${l.label ? ` (${l.label})` : ""}${l.dashed ? " [dashed]" : ""}`).join("\n")}` +
        (d.note ? `\nNote on the diagram: ${d.note}` : "")
      );
    }
    case "map":
      return (
        `Two maps on a 100×100 grid (x right, y down; north is up). [The candidate sees the maps only, not these coordinates: judge locations and changes by direction and relative position, never by the numbers.]\n${d.before.title}: ${d.before.features.map((f) => `${f.label} (${f.kind}) at x${f.x},y${f.y}`).join("; ")}\n` +
        `${d.after.title}: ${d.after.features.map((f) => `${f.label} (${f.kind}) at x${f.x},y${f.y}`).join("; ")}`
      );
    case "mixed":
      return d.parts.map(describeVisual).join("\n\n");
  }
}
