import type { VisualData } from "../content-schemas";
import type { ChartFacts } from "./rules";

/** Figures the student could have read off a Task 1 visual. Process and map visuals have none. */
export function chartFacts(v: VisualData, titleText = ""): ChartFacts {
  const groups: ChartFacts["groups"] = [];
  const labels: string[] = [];
  let tolerance = 0;
  const add = (name: string, values: number[]) => values.length && groups.push({ name: name.toLowerCase(), values });
  const walk = (x: VisualData) => {
    switch (x.kind) {
      case "line":
        x.series.forEach((s) => add(s.name, s.values));
        labels.push(...x.xLabels);
        tolerance = Math.max(tolerance, Math.max(...x.series.flatMap((s) => s.values)) * 0.05);
        break;
      case "bar":
        x.series.forEach((s) => add(s.name, s.values));
        x.categories.forEach((c, i) => add(c, x.series.map((s) => s.values[i]).filter((n) => n !== undefined)));
        labels.push(...x.categories, ...x.series.map((s) => s.name));
        if (!x.horizontal) tolerance = Math.max(tolerance, Math.max(...x.series.flatMap((s) => s.values)) * 0.05);
        break;
      case "pie":
        x.charts.forEach((c) => {
          c.slices.forEach((s) => add(s.label, [s.value]));
          labels.push(c.title);
        });
        tolerance = Math.max(tolerance, 1);
        break;
      case "table": {
        const num = (c: string) => Number(c.replace(/[^\d.-]/g, ""));
        x.rows.forEach((r) => add(r[0], r.slice(1).filter((c) => /\d/.test(c)).map(num).filter(Number.isFinite)));
        labels.push(...x.columns, ...x.rows.map((r) => r[0]));
        tolerance = Math.max(tolerance, 0.5);
        break;
      }
      case "mixed":
        x.parts.forEach(walk);
    }
  };
  walk(v);
  const years = `${titleText} ${labels.join(" ")}`.match(/\b(19|20)\d\d\b/g)?.map(Number) ?? [];
  return { groups, tolerance, labels: [...labels, titleText], past: years.length > 0 && Math.max(...years) <= 2025 };
}
