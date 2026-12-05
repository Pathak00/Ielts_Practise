"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Settings } from "@/lib/settings";
import { postJson, ErrorBox } from "@/components/ui";

export default function SettingsForm({ initial }: { initial: Settings }) {
  const [s, setS] = useState(initial);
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
      <div>
        <label className="label">Marking model</label>
        <select className="input" value={s.model} onChange={(e) => set("model", e.target.value as Settings["model"])}>
          <option value="claude-opus-5-5">Claude Opus 5.5 (best)</option>
          <option value="claude-sonnet-5-5">Claude Sonnet 5.5 (cheaper)</option>
        </select>
      </div>
      <div>
        <label className="label">Reading minutes per passage</label>
        <input type="number" min={10} max={30} className="input" value={s.readingMinutesPerPassage} onChange={(e) => set("readingMinutesPerPassage", Number(e.target.value))} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primary">Save</button>
        {saved && <span className="text-sm text-emerald-700">Saved ✓</span>}
        <ErrorBox error={err} />
      </div>
    </form>
  );
}
