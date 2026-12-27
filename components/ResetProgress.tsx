"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const SCOPES = [
  { value: "all", label: "Everything (all four skills)" },
  { value: "listening", label: "Listening only" },
  { value: "reading", label: "Reading only" },
  { value: "writing", label: "Writing only" },
  { value: "speaking", label: "Speaking only" },
] as const;

/** Reset with a typed confirmation. userId/email set = the admin resetting someone else. */
export default function ResetProgress({ userId, email, compact }: { userId?: number; email?: string; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<string>("all");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  const whose = email ? `${email}'s` : "your";
  const what = scope === "all" ? "all scores, tests, essays, recordings, mistakes, mock tests and study time" : `every ${scope} score, test, mistake and study-time entry`;

  if (!open)
    return (
      <div className="space-y-1">
        <button type="button" className={compact ? "btn-ghost text-rose-700" : "btn-secondary text-rose-700"} onClick={() => { setOpen(true); setMsg(null); }}>
          ↺ Reset {email ? "scores" : "my scores"}
        </button>
        {msg && <p className="text-sm text-emerald-700">{msg}</p>}
      </div>
    );

  return (
    <div className="space-y-3 rounded-xl border-2 border-rose-200 bg-rose-50 p-4 text-sm">
      <p className="font-semibold text-rose-900">⚠️ Reset {whose} scores. This cannot be undone.</p>
      <label className="block">
        <span className="label">What to reset</span>
        <select className="input" value={scope} onChange={(e) => setScope(e.target.value)}>
          {SCOPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
      </label>
      <p className="text-rose-900">
        This permanently deletes {whose} {what}. Deleted results can&apos;t be brought back.
        {scope === "all" && " The 30-day plan starts again from today."} The account, settings and vocabulary cards are kept.
        {!email && <> If you might want them later, <a href="/api/backup" className="font-semibold underline">download your data</a> first.</>}
      </p>
      <label className="block">
        <span className="label">Type RESET to confirm</span>
        <input className="input" value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" placeholder="RESET" />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={word !== "RESET" || busy}
          className="btn-primary bg-rose-600 hover:bg-rose-700 disabled:opacity-40"
          onClick={async () => {
            setBusy(true);
            setErr(null);
            try {
              const r = await fetch("/api/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ scope, confirm: word, ...(userId ? { userId } : {}) }) });
              const j = await r.json();
              if (!r.ok) throw new Error(j.error || "Reset failed");
              setMsg(`Done: ${j.report.attempts} tests, ${j.report.mistakes} mistakes and ${j.report.activity} study entries deleted.`);
              setOpen(false);
              setWord("");
              router.refresh();
            } catch (e) {
              setErr(String(e instanceof Error ? e.message : e));
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Resetting…" : "Permanently reset"}
        </button>
        <button type="button" className="btn-ghost" onClick={() => { setOpen(false); setWord(""); setErr(null); }}>Cancel</button>
        {err && <span className="text-rose-700">{err}</span>}
      </div>
    </div>
  );
}
