"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { AiSettings } from "@/lib/settings";
import type { Settings } from "@/lib/settings";
import { postJson, ErrorBox } from "@/components/ui";

/** Admin: who marks Writing & Speaking for every account. */
export default function AdminAppSettings({ initial, ollamaModels }: { initial: AiSettings; ollamaModels: { name: string; sizeGB: number; vision: boolean }[] | null }) {
  const [s, setS] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const set = <K extends keyof AiSettings>(k: K, v: Settings[K]) => {
    setS({ ...s, [k]: v });
    setSaved(false);
  };
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await postJson("/api/admin/settings", { engine: s.engine, model: s.model, ollamaModel: s.ollamaModel });
          setSaved(true);
          router.refresh();
        } catch (e) {
          setErr(String(e));
        }
      }}
    >
      <div className="space-y-3 rounded-xl bg-slate-50 p-4 sm:col-span-2">
      <div>
        <label className="label">Who marks Writing & Speaking (for every account)</label>
        <select className="input" value={s.engine} onChange={(e) => set("engine", e.target.value as Settings["engine"])}>
          <option value="auto">Automatic: Claude if an API key is set, otherwise local AI, otherwise copy & paste</option>
          <option value="claude">Claude API (best, needs an API key, paid per use)</option>
          <option value="ollama">Local AI with Ollama (free, offline, rougher marks)</option>
          <option value="copy">Copy & paste into claude.ai (free account works)</option>
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Claude model (API)</label>
          <select className="input" value={s.model} onChange={(e) => set("model", e.target.value as Settings["model"])}>
            <option value="claude-opus-5-5">Claude Opus 5.5 (best)</option>
            <option value="claude-sonnet-5-5">Claude Sonnet 5.5 (cheaper)</option>
          </select>
        </div>
        <div>
          <label className="label">Local model (Ollama)</label>
          {ollamaModels && ollamaModels.length > 0 ? (
            <select className="input" value={s.ollamaModel} onChange={(e) => set("ollamaModel", e.target.value)}>
              {!ollamaModels.some((m) => m.name === s.ollamaModel) && <option value={s.ollamaModel}>{s.ollamaModel} (not installed)</option>}
              {ollamaModels.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name} · {m.sizeGB} GB{m.vision ? " · reads photos" : ""}{m.name.startsWith("gemma3:4b") ? " · recommended" : ""}
                </option>
              ))}
            </select>
          ) : (
            <input className="input" value={s.ollamaModel} onChange={(e) => set("ollamaModel", e.target.value)} />
          )}
          <p className="mt-1 text-xs text-slate-500">{ollamaModels ? "Tested: gemma3:4b ranks essays correctly; 3B models don't." : "Ollama is not running, so installed models can't be listed."}</p>
        </div>
      </div>
    </div>
      <div className="flex items-center gap-3">
        <button className="btn-primary">Save</button>
        {saved && <span className="text-sm text-emerald-700">Saved ✓</span>}
        <ErrorBox error={err} />
      </div>
    </form>
  );
}
