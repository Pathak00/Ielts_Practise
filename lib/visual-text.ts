import type { VisualData } from "./content-schemas";

/** Plain-text rendering of a Task 1 visual, so a text-only marker can check data accuracy. */
export function describeVisual(d: VisualData): string {
  switch (d.kind) {
    case "line":
      return `Line graph (${d.unit}). X axis: ${d.xLabels.join(", ")}.\n` + d.series.map((s) => `${s.name}: ${s.values.join(", ")}`).join("\n");
    case "bar":
      return (
        `Bar chart (${d.unit}). Categories: ${d.categories.join(", ")}.\n` +
        d.series.map((s) => `${s.name}: ${s.values.map((v, i) => `${d.categories[i]} ${v}`).join("; ")}`).join("\n")
      );
    case "pie":
      return d.charts.map((c) => `Pie "${c.title}": ${c.slices.map((s) => `${s.label} ${s.value}%`).join(", ")}`).join("\n");
    case "table":
      return `Table.\n${d.columns.join(" | ")}\n${d.rows.map((r) => r.join(" | ")).join("\n")}`;
    case "process":
      return `Process diagram (${d.cyclic ? "cyclical" : "linear"}):\n${d.steps.map((s, i) => `${i + 1}. ${s.label}${s.detail ? ` — ${s.detail}` : ""}`).join("\n")}`;
    case "map":
      return (
        `Two maps on a 100×100 grid (x right, y down; north is up).\n${d.before.title}: ${d.before.features.map((f) => `${f.label} (${f.kind}) at x${f.x},y${f.y}`).join("; ")}\n` +
        `${d.after.title}: ${d.after.features.map((f) => `${f.label} (${f.kind}) at x${f.x},y${f.y}`).join("; ")}`
      );
    case "mixed":
      return d.parts.map(describeVisual).join("\n\n");
  }
}
