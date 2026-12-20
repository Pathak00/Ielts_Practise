import type { WritingMark } from "@/lib/marking-schemas";
import { Band } from "./ui";
import { formatBand } from "@/lib/scoring";
import { countWords } from "@/lib/prompts";

const NAMES = (task: 1 | 2) => ({ ta: task === 1 ? "Task Achievement" : "Task Response", cc: "Coherence & Cohesion", lr: "Lexical Resource", gra: "Grammatical Range & Accuracy" });

export function markerLabel(by?: string) {
  if (by === "paste") return "via claude.ai";
  if (by?.startsWith("ollama:")) return `by local AI (${by.slice(7)}), rough estimate ±1 band`;
  return "by Claude";
}

export default function WritingMarkView({
  task,
  mark,
  taskBand,
  answer,
  legibility,
  markedBy,
  model,
  overview,
}: {
  task: 1 | 2;
  mark: WritingMark;
  taskBand: number;
  answer: string;
  legibility?: string;
  markedBy?: string;
  model?: string;
  overview?: string;
}) {
  const names = NAMES(task);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3">
        <Band value={Math.round(taskBand * 2) / 2} />
        <div className="text-sm">
          <b>Task {task} band: {formatBand(taskBand)}</b> <span className="tag-estimate">estimate</span>
          <div className="text-xs text-slate-500">mean of 4 criteria · marked {markerLabel(markedBy)} · {countWords(answer)} words (marker counted {mark.wordCount})</div>
        </div>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {(Object.keys(names) as (keyof typeof names)[]).map((k) => (
          <div key={k} className="flex gap-3 rounded-lg border border-slate-200 p-3">
            <Band value={mark.criteria[k].band} size="sm" />
            <div className="text-sm">
              <div className="font-semibold">{names[k]}</div>
              <div className="text-slate-600">{mark.criteria[k].reason}</div>
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-lg border-l-4 border-indigo-500 bg-indigo-50 p-3 text-sm"><b>Most important fix:</b> {mark.overallComment}</div>
      <div>
        <h3 className="mb-2 font-semibold">Top errors</h3>
        <ol className="space-y-2 text-sm">
          {mark.errors.slice(0, 5).map((e, i) => (
            <li key={i} className="rounded-lg border border-slate-200 p-2">
              <span className="tag-approx mr-2">{e.type}</span>
              <span className="text-red-700 line-through">{e.original}</span> → <span className="font-medium text-emerald-700">{e.correction}</span>
              <div className="text-xs text-slate-500">{e.explanation}</div>
            </li>
          ))}
        </ol>
      </div>
      {(legibility || mark.legibility) && <p className="text-sm"><b>Legibility:</b> {legibility || mark.legibility}</p>}
      <div>
        <h3 className="mb-2 font-semibold">Weakest paragraph → Band 8 rewrite</h3>
        <div className="grid gap-2 md:grid-cols-2">
          <div className="rounded-lg bg-red-50 p-3 text-sm"><div className="label">Yours</div>{mark.weakestParagraph.original}</div>
          <div className="rounded-lg bg-emerald-50 p-3 text-sm"><div className="label">Band 8</div>{mark.weakestParagraph.rewrite}</div>
        </div>
        <p className="mt-1 text-xs text-slate-600">{mark.weakestParagraph.why}</p>
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Vocabulary upgrades <span className="text-xs font-normal text-slate-500">(added to your vocab deck)</span></h3>
        <ul className="grid gap-2 sm:grid-cols-3">
          {mark.vocabUpgrades.slice(0, 3).map((v) => (
            <li key={v.word} className="rounded-lg border border-slate-200 p-2 text-sm">
              <b>{v.word}</b> <span className="text-xs text-slate-500">instead of “{v.replaces}”</span>
              <div className="text-xs">{v.meaning}</div>
              <div className="mt-1 text-xs italic text-slate-600">{v.example}</div>
            </li>
          ))}
        </ul>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer font-medium">Your answer</summary>
        <p className="mt-2 whitespace-pre-line font-serif">{answer}</p>
      </details>
      {(model || overview) && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">{model ? "Band 8 model answer" : "Model overview (short)"}</summary>
          <p className="mt-2 whitespace-pre-line font-serif">{model ?? overview}</p>
        </details>
      )}
    </div>
  );
}
