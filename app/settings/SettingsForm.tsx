"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Settings } from "@/lib/settings";
import { postJson, ErrorBox } from "@/components/ui";
import { parseBooks } from "@/lib/cambridge-plan";

export default function SettingsForm({ initial, ollamaModels }: { initial: Settings; ollamaModels: { name: string; sizeGB: number; vision: boolean }[] | null }) {
  const [s, setS] = useState(initial);
  const [booksText, setBooksText] = useState((initial.cambridgeBooks ?? []).join(", "));
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => {
    setS({ ...s, [k]: v });
    setSaved(false);
  };
  return (
    <form
      className="card grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await postJson("/api/settings", s);
          setSaved(true);
          router.refresh();
        } catch (e) {
          setErr(String(e));
        }
      }}
    >
      <div>
        <label className="label">Exam date</label>
        <input type="date" className="input" value={s.examDate} onChange={(e) => set("examDate", e.target.value)} />
        <p className="mt-1 text-xs text-slate-500">Leave empty if you haven&apos;t booked yet: your plan then runs 30 days from when you joined.</p>
      </div>
      <div>
        <label className="label">Target overall band</label>
        <select className="input" value={s.targetBand} onChange={(e) => set("targetBand", Number(e.target.value))}>
          {[6, 6.5, 7, 7.5, 8, 8.5].map((b) => (
            <option key={b} value={b}>{b.toFixed(1)}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="label">Module</label>
        <select className="input" value={s.module} onChange={(e) => set("module", e.target.value as Settings["module"])}>
          <option value="academic">Academic</option>
          <option value="general">General Training</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label">How I take the exam</label>
        <select className="input" value={s.testFormat ?? "computer"} onChange={(e) => set("testFormat", e.target.value as Settings["testFormat"])}>
          <option value="computer">On a computer (computer-delivered IELTS)</option>
          <option value="paper">On paper (pencil and answer sheet)</option>
        </select>
        <p className="mt-1 text-xs text-slate-500">
          {(s.testFormat ?? "computer") === "computer"
            ? "Writing is typed, with a word count; Listening gives 2 minutes to check at the end; Reading answers go straight into the boxes on screen. Speaking is face to face either way."
            : "Writing is handwritten and photographed for marking; Listening gives 10 minutes at the end to transfer answers."}{" "}
          Your past attempts and scores are kept whichever you choose.
        </p>
      </div>
      <div>
        <label className="label">Booking body (changes official links)</label>
        <select className="input" value={s.bookingBody} onChange={(e) => set("bookingBody", e.target.value as Settings["bookingBody"])}>
          <option value="bc">British Council</option>
          <option value="idp">IDP</option>
        </select>
      </div>
      <div>
        <label className="label">Day session (Nepal time)</label>
        <input type="time" className="input" value={s.daySessionTime} onChange={(e) => set("daySessionTime", e.target.value)} />
      </div>
      <div>
        <label className="label">Night session (Nepal time)</label>
        <input type="time" className="input" value={s.nightSessionTime} onChange={(e) => set("nightSessionTime", e.target.value)} />
      </div>
      <div className="space-y-3 rounded-xl bg-slate-50 p-4 sm:col-span-2">
        <div>
          <label className="label">Who marks my Writing & Speaking</label>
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
      <div>
        <label className="label">Reading minutes per passage</label>
        <input type="number" min={10} max={30} className="input" value={s.readingMinutesPerPassage} onChange={(e) => set("readingMinutesPerPassage", Number(e.target.value))} />
      </div>
      <div>
        <label className="label">Cambridge IELTS books you have</label>
        <input
          className="input"
          placeholder="e.g. 21, 20, 19"
          value={booksText}
          onChange={(e) => {
            setBooksText(e.target.value);
            set("cambridgeBooks", parseBooks(e.target.value));
          }}
        />
        <p className="mt-1 text-xs text-slate-500">Today&apos;s plan adds a test from these books every weekday, in this order (Tests 1–4 of each). Leave empty to use only the app&apos;s own tests.</p>
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary">Save</button>
        {saved && <span className="text-sm text-emerald-700">Saved ✓</span>}
        <ErrorBox error={err} />
      </div>
    </form>
  );
}
