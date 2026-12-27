// Dependency-free SVG charts: used for Task 1 visuals and the tracker.
import type { VisualData } from "@/lib/content-schemas";

export const PALETTE = ["#2563eb", "#dc2626", "#059669", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#4b5563"];
const DASH = ["", "6 3", "2 3", "8 3 2 3", "", "6 3"];

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const m = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
  return m * p;
}

function Legend({ names, dashed = false }: { names: string[]; dashed?: boolean }) {
  return (
    <div className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-slate-700">
      {names.map((n, i) => (
        <span key={n} className="inline-flex items-center gap-1">
          <svg width="22" height="8">
            <line x1="0" y1="4" x2="22" y2="4" stroke={PALETTE[i % PALETTE.length]} strokeWidth="3" strokeDasharray={dashed ? DASH[i % DASH.length] : ""} />
          </svg>
          {n}
        </span>
      ))}
    </div>
  );
}

export interface LineSeries {
  name: string;
  values: (number | null)[];
  dashed?: boolean;
  color?: string;
}

export function LineChart({
  xLabels,
  series,
  unit = "",
  yMin,
  yMax,
  height = 260,
  title,
}: {
  xLabels: string[];
  series: LineSeries[];
  unit?: string;
  yMin?: number;
  yMax?: number;
  height?: number;
  title?: string;
}) {
  const W = 600;
  const H = height;
  const pad = { l: 48, r: 12, t: title ? 28 : 12, b: 40 };
  const all = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const lo = yMin ?? 0;
  const hi = yMax ?? niceMax(Math.max(1, ...all));
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (xLabels.length === 1 ? iw / 2 : (i * iw) / (xLabels.length - 1));
  const y = (v: number) => pad.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  // whole-number steps when the range allows it (e.g. bands 3–9 → 6 ticks)
  const ticks = Number.isInteger(hi - lo) && hi - lo >= 2 && hi - lo <= 10 ? hi - lo : 5;
  const skip = Math.ceil(xLabels.length / 10);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title}>
        {title && (
          <text x={W / 2} y={16} textAnchor="middle" className="fill-slate-800 text-[13px] font-semibold">
            {title}
          </text>
        )}
        {Array.from({ length: ticks + 1 }, (_, i) => lo + ((hi - lo) * i) / ticks).map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#e5e7eb" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="fill-slate-500 text-[11px]">
              {+v.toFixed(2)}
            </text>
          </g>
        ))}
        {xLabels.map((l, i) =>
          i % skip === 0 ? (
            <text key={i} x={x(i)} y={H - pad.b + 16} textAnchor="middle" className="fill-slate-600 text-[11px]">
              {l}
            </text>
          ) : null,
        )}
        {unit && (
          <text x={12} y={pad.t + ih / 2} transform={`rotate(-90 12 ${pad.t + ih / 2})`} textAnchor="middle" className="fill-slate-500 text-[11px]">
            {unit}
          </text>
        )}
        {series.map((s, si) => {
          const color = s.color ?? PALETTE[si % PALETTE.length];
          const pts = s.values.map((v, i) => (v === null ? null : [x(i), y(v)] as const));
          let d = "";
          let pen = false;
          for (const p of pts) {
            if (!p) {
              pen = false;
              continue;
            }
            d += `${pen ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
            pen = true;
          }
          return (
            <g key={s.name}>
              <path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeDasharray={s.dashed ? "6 4" : DASH[si % DASH.length]} />
              {pts.map((p, i) => (p ? <circle key={i} cx={p[0]} cy={p[1]} r={3.2} fill={s.dashed ? "#fff" : color} stroke={color} strokeWidth={1.5} /> : null))}
            </g>
          );
        })}
      </svg>
      {series.length > 1 && <Legend names={series.map((s) => s.name)} dashed />}
    </div>
  );
}

export function BarChart({
  categories,
  series,
  unit = "",
  horizontal = false,
  title,
  max,
  height,
}: {
  categories: string[];
  series: { name: string; values: number[] }[];
  unit?: string;
  horizontal?: boolean;
  title?: string;
  max?: number;
  height?: number;
}) {
  const W = 600;
  const all = series.flatMap((s) => s.values);
  const hi = max ?? niceMax(Math.max(1, ...all));
  const ticks = 5;
  if (horizontal) {
    const rowH = Math.max(18, 12 * series.length + 8);
    const pad = { l: 150, r: 40, t: title ? 28 : 10, b: 24 };
    const H = height ?? pad.t + pad.b + rowH * categories.length;
    const iw = W - pad.l - pad.r;
    const xs = (v: number) => pad.l + (v / hi) * iw;
    const bh = (rowH - 6) / series.length;
    return (
      <div>
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title}>
          {title && (
            <text x={W / 2} y={16} textAnchor="middle" className="fill-slate-800 text-[13px] font-semibold">
              {title}
            </text>
          )}
          {Array.from({ length: ticks + 1 }, (_, i) => (hi * i) / ticks).map((v) => (
            <g key={v}>
              <line x1={xs(v)} x2={xs(v)} y1={pad.t} y2={H - pad.b} stroke="#e5e7eb" />
              <text x={xs(v)} y={H - pad.b + 14} textAnchor="middle" className="fill-slate-500 text-[11px]">
                {+v.toFixed(1)}
              </text>
            </g>
          ))}
          {categories.map((c, ci) => (
            <g key={c}>
              <text x={pad.l - 6} y={pad.t + ci * rowH + rowH / 2 + 4} textAnchor="end" className="fill-slate-700 text-[11px]">
                {c.length > 26 ? c.slice(0, 25) + "…" : c}
              </text>
              {series.map((s, si) => (
                <g key={s.name}>
                  <rect x={pad.l} y={pad.t + ci * rowH + 3 + si * bh} width={Math.max(0, xs(s.values[ci]) - pad.l)} height={bh - 1} fill={PALETTE[si % PALETTE.length]} rx={2} />
                  <text x={xs(s.values[ci]) + 4} y={pad.t + ci * rowH + 3 + si * bh + bh / 2 + 3} className="fill-slate-600 text-[10px]">
                    {s.values[ci]}
                    {unit === "%" ? "%" : ""}
                  </text>
                </g>
              ))}
            </g>
          ))}
        </svg>
        {series.length > 1 && <Legend names={series.map((s) => s.name)} />}
      </div>
    );
  }
  const H = height ?? 280;
  const pad = { l: 48, r: 12, t: title ? 28 : 12, b: 48 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const y = (v: number) => pad.t + ih - (v / hi) * ih;
  const gw = iw / categories.length;
  const bw = (gw * 0.8) / series.length;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={title}>
        {title && (
          <text x={W / 2} y={16} textAnchor="middle" className="fill-slate-800 text-[13px] font-semibold">
            {title}
          </text>
        )}
        {Array.from({ length: ticks + 1 }, (_, i) => (hi * i) / ticks).map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} stroke="#e5e7eb" />
            <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="fill-slate-500 text-[11px]">
              {+v.toFixed(1)}
            </text>
          </g>
        ))}
        {unit && (
          <text x={12} y={pad.t + ih / 2} transform={`rotate(-90 12 ${pad.t + ih / 2})`} textAnchor="middle" className="fill-slate-500 text-[11px]">
            {unit}
          </text>
        )}
        {categories.map((c, ci) => (
          <g key={c}>
            {series.map((s, si) => (
              <rect
                key={s.name}
                x={pad.l + ci * gw + gw * 0.1 + si * bw}
                y={y(s.values[ci])}
                width={bw - 1}
                height={Math.max(0, pad.t + ih - y(s.values[ci]))}
                fill={PALETTE[si % PALETTE.length]}
                rx={2}
              />
            ))}
            <text x={pad.l + ci * gw + gw / 2} y={H - pad.b + 15} textAnchor="middle" className="fill-slate-700 text-[11px]">
              {c.length > 14 ? c.slice(0, 13) + "…" : c}
            </text>
          </g>
        ))}
      </svg>
      {series.length > 1 && <Legend names={series.map((s) => s.name)} />}
    </div>
  );
}

export function PieChart({ title, slices }: { title: string; slices: { label: string; value: number }[] }) {
  const total = slices.reduce((a, s) => a + s.value, 0) || 1;
  let acc = 0;
  const R = 80;
  const C = 100;
  return (
    <div className="flex flex-col items-center">
      <div className="mb-1 text-sm font-semibold text-slate-800">{title}</div>
      <svg viewBox="0 0 200 200" className="w-48">
        {slices.map((s, i) => {
          const a0 = (acc / total) * Math.PI * 2 - Math.PI / 2;
          acc += s.value;
          const a1 = (acc / total) * Math.PI * 2 - Math.PI / 2;
          const large = a1 - a0 > Math.PI ? 1 : 0;
          const d = `M${C},${C} L${C + R * Math.cos(a0)},${C + R * Math.sin(a0)} A${R},${R} 0 ${large} 1 ${C + R * Math.cos(a1)},${C + R * Math.sin(a1)} Z`;
          const am = (a0 + a1) / 2;
          return (
            <g key={s.label}>
              <path d={d} fill={PALETTE[i % PALETTE.length]} stroke="#fff" strokeWidth={1.5} />
              {s.value / total > 0.05 && (
                <text x={C + R * 0.62 * Math.cos(am)} y={C + R * 0.62 * Math.sin(am) + 4} textAnchor="middle" className="fill-white text-[11px] font-semibold">
                  {s.value}%
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-1 grid grid-cols-1 gap-0.5 text-xs">
        {slices.map((s, i) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: PALETTE[i % PALETTE.length] }} />
            {s.label} ({s.value}%)
          </span>
        ))}
      </div>
    </div>
  );
}

export function DataTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} className="border border-slate-300 bg-slate-100 px-2 py-1.5 text-left font-semibold">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={`border border-slate-300 px-2 py-1.5 ${j === 0 ? "font-medium" : "text-right tabular-nums"}`}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ProcessDiagram({ steps, cyclic }: { steps: { label: string; detail?: string }[]; cyclic: boolean }) {
  const cols = 3;
  const W = 600;
  const bw = 160;
  const bh = 64;
  const gapX = (W - cols * bw) / (cols + 1);
  const rowH = 100;
  const rows = Math.ceil(steps.length / cols);
  const H = rows * rowH + 20 + (cyclic ? 20 : 0);
  // snake layout so arrows stay short
  const pos = steps.map((_, i) => {
    const r = Math.floor(i / cols);
    const c = r % 2 === 0 ? i % cols : cols - 1 - (i % cols);
    return { x: gapX + c * (bw + gapX), y: 14 + r * rowH };
  });
  const center = (i: number) => ({ cx: pos[i].x + bw / 2, cy: pos[i].y + bh / 2 });
  const edge = (a: number, b: number) => {
    const A = center(a);
    const B = center(b);
    const dx = B.cx - A.cx;
    const dy = B.cy - A.cy;
    if (Math.abs(dy) < 1) {
      const s = Math.sign(dx);
      return { x1: A.cx + (s * bw) / 2, y1: A.cy, x2: B.cx - (s * bw) / 2 - s * 4, y2: B.cy };
    }
    return { x1: A.cx, y1: A.cy + bh / 2, x2: B.cx, y2: B.cy - bh / 2 - 4 };
  };
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img">
      <defs>
        <marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#475569" />
        </marker>
      </defs>
      {steps.slice(0, -1).map((_, i) => {
        const e = edge(i, i + 1);
        return <line key={i} {...e} stroke="#475569" strokeWidth={2} markerEnd="url(#arr)" />;
      })}
      {cyclic && steps.length > 2 && (() => {
        const L = center(steps.length - 1);
        const F = center(0);
        const yb = H - 10;
        return (
          <path
            d={`M${L.cx},${L.cy + bh / 2} L${L.cx},${yb} L${8},${yb} L${8},${F.cy} L${pos[0].x - 4},${F.cy}`}
            fill="none"
            stroke="#475569"
            strokeWidth={2}
            strokeDasharray="5 3"
            markerEnd="url(#arr)"
          />
        );
      })()}
      {steps.map((s, i) => (
        <g key={i}>
          <rect x={pos[i].x} y={pos[i].y} width={bw} height={bh} rx={10} fill="#eff6ff" stroke="#2563eb" strokeWidth={1.5} />
          <text x={pos[i].x + 10} y={pos[i].y + 18} className="fill-blue-700 text-[11px] font-bold">
            {i + 1}
          </text>
          <foreignObject x={pos[i].x + 22} y={pos[i].y + 4} width={bw - 28} height={bh - 8}>
            <div style={{ fontSize: 11, lineHeight: 1.25, color: "#1e293b" }}>
              <b>{s.label}</b>
              {s.detail ? <div style={{ color: "#475569" }}>{s.detail}</div> : null}
            </div>
          </foreignObject>
        </g>
      ))}
    </svg>
  );
}

type FlowNodeT = { id: string; label: string; detail?: string; col: number; row: number; shape?: "step" | "input" | "output" | "part" };
type FlowLinkT = { from: string; to: string; label?: string; dashed?: boolean };
const FLOW_STYLE: Record<string, { fill: string; stroke: string; ink: string }> = {
  step: { fill: "#eff6ff", stroke: "#2563eb", ink: "#1e3a8a" },
  input: { fill: "#fef3c7", stroke: "#ca8a04", ink: "#713f12" },
  output: { fill: "#dcfce7", stroke: "#16a34a", ink: "#14532d" },
  part: { fill: "#f1f5f9", stroke: "#475569", ink: "#0f172a" },
};

/** "How it works" diagrams and branching processes: boxes on a grid joined by (optionally labelled) arrows. */
export function FlowDiagram({ nodes, links, note }: { nodes: FlowNodeT[]; links: FlowLinkT[]; note?: string }) {
  const cols = Math.max(2, ...nodes.map((n) => n.col + 1));
  const rows = Math.max(...nodes.map((n) => n.row + 1));
  const W = 600;
  const cellW = W / cols;
  const bw = Math.min(140, cellW - 70); // leaves room for a short label between side-by-side boxes
  const bh = 58;
  const rowH = 100;
  const H = rows * rowH - (rowH - bh) + 28;
  const at = new Map(nodes.map((n) => [n.id, { cx: (n.col + 0.5) * cellW, cy: 14 + n.row * rowH + bh / 2 }]));
  // where the line from a box centre towards (dx, dy) leaves the box
  const clip = (dx: number, dy: number) => Math.min(dx ? (bw / 2) / Math.abs(dx) : Infinity, dy ? (bh / 2) / Math.abs(dy) : Infinity);
  return (
    <figure className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[540px]" role="img">
        <defs>
          <marker id="farr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" fill="#475569" />
          </marker>
        </defs>
        {links.map((l, i) => {
          const A = at.get(l.from);
          const B = at.get(l.to);
          if (!A || !B) return null;
          const dx = B.cx - A.cx;
          const dy = B.cy - A.cy;
          const t = clip(dx, dy);
          const pad = 3 / Math.hypot(dx, dy);
          const x1 = A.cx + dx * t;
          const y1 = A.cy + dy * t;
          const x2 = B.cx - dx * (t + pad);
          const y2 = B.cy - dy * (t + pad);
          const mx = (x1 + x2) / 2;
          const my = (y1 + y2) / 2;
          const lw = (l.label?.length ?? 0) * 5.4 + 8;
          return (
            <g key={i}>
              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#475569" strokeWidth={2} strokeDasharray={l.dashed ? "5 3" : undefined} markerEnd="url(#farr)" />
              {l.label && (
                <g>
                  <rect x={mx - lw / 2} y={my - 8} width={lw} height={15} rx={3} fill="#ffffff" stroke="#cbd5e1" strokeWidth={0.6} />
                  <text x={mx} y={my + 3} textAnchor="middle" style={{ fontSize: 10, fontStyle: "italic" }} className="fill-slate-700">
                    {l.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}
        {nodes.map((n) => {
          const c = at.get(n.id)!;
          const st = FLOW_STYLE[n.shape ?? "step"];
          return (
            <g key={n.id}>
              <rect x={c.cx - bw / 2} y={c.cy - bh / 2} width={bw} height={bh} rx={n.shape === "part" ? 3 : 10} fill={st.fill} stroke={st.stroke} strokeWidth={1.5} />
              <foreignObject x={c.cx - bw / 2 + 5} y={c.cy - bh / 2 + 4} width={bw - 10} height={bh - 8}>
                <div style={{ fontSize: 11, lineHeight: 1.25, color: st.ink, textAlign: "center" }}>
                  <b>{n.label}</b>
                  {n.detail ? <div style={{ color: "#475569" }}>{n.detail}</div> : null}
                </div>
              </foreignObject>
            </g>
          );
        })}
      </svg>
      {note && <figcaption className="mt-1 text-center text-xs text-slate-500">{note}</figcaption>}
    </figure>
  );
}

const MAP_STYLE: Record<string, { fill: string; stroke: string }> = {
  building: { fill: "#cbd5e1", stroke: "#475569" },
  road: { fill: "#9ca3af", stroke: "#6b7280" },
  park: { fill: "#bbf7d0", stroke: "#16a34a" },
  water: { fill: "#bfdbfe", stroke: "#2563eb" },
  field: { fill: "#fef3c7", stroke: "#ca8a04" },
  car_park: { fill: "#e5e7eb", stroke: "#374151" },
  trees: { fill: "#86efac", stroke: "#15803d" },
  sports: { fill: "#fecaca", stroke: "#dc2626" },
};

function MapPanel({ title, features }: { title: string; features: { label: string; kind: string; x: number; y: number; w: number; h: number }[] }) {
  return (
    <div>
      <div className="mb-1 text-center text-sm font-semibold">{title}</div>
      <svg viewBox="0 0 100 100" className="w-full rounded border border-slate-300 bg-white">
        {features.map((f, i) => {
          const st = MAP_STYLE[f.kind] ?? MAP_STYLE.building;
          return (
            <g key={i}>
              <rect x={f.x} y={f.y} width={f.w} height={f.h} fill={st.fill} stroke={st.stroke} strokeWidth={0.4} rx={f.kind === "water" || f.kind === "trees" ? 3 : 0.5} />
              <text x={f.x + f.w / 2} y={f.y + f.h / 2 + 1.2} textAnchor="middle" style={{ fontSize: Math.min(3.4, (f.w - 1) / (0.52 * f.label.length)) }} className="fill-slate-800">
                {f.label}
              </text>
            </g>
          );
        })}
        <text x={95} y={7} textAnchor="middle" style={{ fontSize: 4 }} className="fill-slate-600">
          N↑
        </text>
      </svg>
    </div>
  );
}

/** Renders any Task 1 visual from its JSON data. */
export function Visual({ data, title }: { data: VisualData; title?: string }) {
  switch (data.kind) {
    case "line":
      return <LineChart xLabels={data.xLabels} series={data.series} unit={data.unit} title={title} />;
    case "bar":
      return <BarChart categories={data.categories} series={data.series} unit={data.unit} horizontal={data.horizontal} title={title} />;
    case "pie":
      return (
        <div>
          {title && <div className="mb-2 text-center text-sm font-semibold">{title}</div>}
          <div className="flex flex-wrap justify-center gap-6">
            {data.charts.map((c) => (
              <PieChart key={c.title} title={c.title} slices={c.slices} />
            ))}
          </div>
        </div>
      );
    case "table":
      return (
        <div>
          {title && <div className="mb-2 text-center text-sm font-semibold">{title}</div>}
          <DataTable columns={data.columns} rows={data.rows} />
        </div>
      );
    case "process":
      return (
        <div>
          {title && <div className="mb-2 text-center text-sm font-semibold">{title}</div>}
          <ProcessDiagram steps={data.steps} cyclic={data.cyclic} />
        </div>
      );
    case "flow":
      return (
        <div>
          {title && <div className="mb-2 text-center text-sm font-semibold">{title}</div>}
          <FlowDiagram nodes={data.nodes} links={data.links} note={data.note} />
        </div>
      );
    case "map":
      return (
        <div>
          {title && <div className="mb-2 text-center text-sm font-semibold">{title}</div>}
          <div className="grid gap-3 sm:grid-cols-2">
            <MapPanel {...data.before} />
            <MapPanel {...data.after} />
          </div>
        </div>
      );
    case "mixed":
      return (
        <div className="space-y-4">
          {title && <div className="text-center text-sm font-semibold">{title}</div>}
          {data.parts.map((p, i) => (
            <Visual key={i} data={p} />
          ))}
        </div>
      );
  }
}
