"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { OfficialSource } from "@/lib/content-schemas";
import { LISTENING_TYPES, LISTENING_TYPE_LABELS, ERROR_REASONS } from "@/lib/official";
import { parseNumberedList, isCorrect } from "@/lib/answers";
import { rawToBand, formatBand } from "@/lib/scoring";
import { postJson, ErrorBox, Band } from "@/components/ui";

interface Row { n: number; my: string; key: string; type: string; reason: string }

const blankRows = (type: string): Row[] => Array.from({ length: 40 }, (_, i) => ({ n: i + 1, my: "", key: "", type, reason: "" }));

export default function OfficialEntry({ sources, initialSection, readingLabels, mockId, onSaved }: {
  sources: OfficialSource[];
  initialSection: "listening" | "reading";
  readingLabels: Record<string, string>;
  mockId?: number;
  onSaved?: (r: { id: number; raw: number; band: number }) => void;
}) {
  const [section, setSection] = useState<"listening" | "reading">(initialSection);
  const secSources = sources.filter((s) => s.sections.includes(section));
  const [sourceId, setSourceId] = useState(secSources[0]?.id ?? "other");
  const source = sources.find((s) => s.id === sourceId);
  const [test, setTest] = useState(source?.tests?.[0] ?? "Test 1");
  const [otherName, setOtherName] = useState("");
  const [mode, setMode] = useState<"answers" | "raw">("answers");
  const [raw, setRaw] = useState(30);
  const types = section === "listening" ? (LISTENING_TYPES as readonly string[]) : Object.keys(readingLabels);
  const labels = section === "listening" ? LISTENING_TYPE_LABELS : readingLabels;
  const [rows, setRows] = useState<Row[]>(blankRows(types[0]));
  const [range, setRange] = useState({ from: 1, to: 10, type: types[0] });
  const [result, setResult] = useState<{ raw: number; band: number } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const marked = useMemo(() => rows.map((r) => (r.key.trim() ? isCorrect(r.my, [r.key]) : null)), [rows]);
  const liveRaw = marked.filter((m) => m === true).length;

  const setRow = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const paste = (field: "my" | "key", text: string) => {
    const m = parseNumberedList(text);
    setRows(rows.map((r) => (m[r.n] !== undefined ? { ...r, [field]: m[r.n] } : r)));
  };

  async function save() {
    setBusy(true);
    setErr(null);
    try {
      const src = sourceId === "other" ? otherName || "Other" : source?.name ?? sourceId;
      const r = await postJson<{ id: number; raw: number; band: number }>("/api/official", {
        section, source: src, test, mode, raw, rows: mode === "answers" ? rows : undefined, kind: mockId ? "mock" : "official", mockId,
      });
      setResult(r);
      onSaved?.(r);
      if (mockId) router.push(`/mock/${mockId}`);
      else router.refresh();
    } catch (e) {
      setErr(String((e as Error).message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card space-y-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label">Section</label>
          <select className="input" value={section} onChange={(e) => {
            const s = e.target.value as "listening" | "reading";
            setSection(s);
            setRows(blankRows(s === "listening" ? LISTENING_TYPES[0] : Object.keys(readingLabels)[0]));
            setRange({ ...range, type: s === "listening" ? LISTENING_TYPES[0] : Object.keys(readingLabels)[0] });
          }} disabled={!!mockId}>
            <option value="listening">Listening</option>
            <option value="reading">Reading (Academic)</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label">Source</label>
          <select className="input" value={sourceId} onChange={(e) => { setSourceId(e.target.value); setTest(sources.find((s) => s.id === e.target.value)?.tests?.[0] ?? "Test 1"); }}>
            {secSources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Test</label>
          {source?.tests && source.tests.length > 1 ? (
            <select className="input" value={test} onChange={(e) => setTest(e.target.value)}>
              {source.tests.map((t) => <option key={t}>{t}</option>)}
            </select>
          ) : (
            <input className="input" value={test} onChange={(e) => setTest(e.target.value)} />
          )}
        </div>
        {sourceId === "other" && (
          <div className="sm:col-span-4">
            <label className="label">Source name</label>
            <input className="input" value={otherName} onChange={(e) => setOtherName(e.target.value)} placeholder="e.g. IELTS Ready mock 3" />
          </div>
        )}
      </div>
      {source?.url && (
        <a href={source.url} target="_blank" rel="noreferrer" className="btn-secondary">🔗 Open {source.name} ↗</a>
      )}
      {source?.note && <p className="text-xs text-slate-500">{source.note}</p>}

      <div className="flex gap-2">
        <button className={mode === "answers" ? "btn-primary" : "btn-secondary"} onClick={() => setMode("answers")}>Enter answers + key (recommended)</button>
        <button className={mode === "raw" ? "btn-primary" : "btn-secondary"} onClick={() => setMode("raw")}>Just the raw score</button>
      </div>

      {mode === "raw" ? (
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <label className="label">Raw score /40</label>
            <input type="number" min={0} max={40} className="input w-28" value={raw} onChange={(e) => setRaw(Number(e.target.value))} />
          </div>
          <div className="flex items-center gap-2"><Band value={rawToBand(raw)} /> <span className="text-sm">band (official table)</span></div>
        </div>
      ) : (
        <>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="label">Paste your answers (one per line, &quot;1 river&quot; ok)</label>
              <textarea className="input h-24 font-mono text-xs" onBlur={(e) => e.target.value && paste("my", e.target.value)} placeholder={"1 Harrington\n2 9.30\n3 B"} />
            </div>
            <div>
              <label className="label">Paste the answer key from your book (alternatives: a / b, optional words in brackets)</label>
              <textarea className="input h-24 font-mono text-xs" onBlur={(e) => e.target.value && paste("key", e.target.value)} placeholder={"1 Harrington\n2 9.30 / half past nine\n3 B"} />
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-2 rounded-lg bg-slate-50 p-2 text-sm">
            <span className="font-medium">Set question type for</span>
            <input type="number" min={1} max={40} className="input w-16" value={range.from} onChange={(e) => setRange({ ...range, from: Number(e.target.value) })} />
            –
            <input type="number" min={1} max={40} className="input w-16" value={range.to} onChange={(e) => setRange({ ...range, to: Number(e.target.value) })} />
            <select className="input w-auto" value={range.type} onChange={(e) => setRange({ ...range, type: e.target.value })}>
              {types.map((t) => <option key={t} value={t}>{labels[t]}</option>)}
            </select>
            <button className="btn-secondary" onClick={() => setRows(rows.map((r) => (r.n >= range.from && r.n <= range.to ? { ...r, type: range.type } : r)))}>Apply</button>
          </div>
          <div className="max-h-[60vh] overflow-auto rounded-lg border border-slate-200">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-100 text-left text-xs uppercase text-slate-500">
                <tr><th className="p-1.5">#</th><th className="p-1.5">Your answer</th><th className="p-1.5">Key</th><th className="p-1.5">Type</th><th className="p-1.5">If wrong: why?</th></tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.n} className={marked[i] === true ? "bg-emerald-50" : marked[i] === false ? "bg-red-50" : ""}>
                    <td className="p-1 text-center font-mono text-xs">{r.n}</td>
                    <td className="p-1"><input className="input py-1" value={r.my} onChange={(e) => setRow(i, { my: e.target.value })} /></td>
                    <td className="p-1"><input className="input py-1" value={r.key} onChange={(e) => setRow(i, { key: e.target.value })} /></td>
                    <td className="p-1">
                      <select className="input py-1 text-xs" value={r.type} onChange={(e) => setRow(i, { type: e.target.value })}>
                        {types.map((t) => <option key={t} value={t}>{labels[t]}</option>)}
                      </select>
                    </td>
                    <td className="p-1">
                      {marked[i] === false && (
                        <select className="input py-1 text-xs" value={r.reason} onChange={(e) => setRow(i, { reason: e.target.value })}>
                          <option value="">—</option>
                          {ERROR_REASONS.map((x) => <option key={x}>{x}</option>)}
                        </select>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm">Live score: <b>{liveRaw}/40</b> → band <b>{formatBand(rawToBand(liveRaw))}</b></p>
        </>
      )}
      <ErrorBox error={err} />
      <div className="flex items-center gap-3">
        <button className="btn-primary" disabled={busy} onClick={save}>Save result</button>
        {result && <span className="text-sm text-emerald-700">Saved ✓ {result.raw}/40 → band {formatBand(result.band)}</span>}
      </div>
    </div>
  );
}
