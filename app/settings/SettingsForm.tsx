"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Settings } from "@/lib/settings";
import { postJson, ErrorBox } from "@/components/ui";
import { parseBooks } from "@/lib/cambridge-plan";

export default function SettingsForm({ initial }: { initial: Settings }) {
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
