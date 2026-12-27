"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

/** Admin: open or close /signup for new students. */
export default function SignupToggle({ open }: { open: boolean }) {
  const [on, setOn] = useState(open);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          try {
            const r = await fetch("/api/admin/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ signupsOpen: !on }) });
            if (!r.ok) throw new Error((await r.json()).error || "Failed");
            setOn(!on);
            router.refresh();
          } catch (e) {
            setErr(e instanceof Error ? e.message : String(e));
          } finally {
            setBusy(false);
          }
        }}
        className={`relative h-7 w-12 rounded-full transition ${on ? "bg-emerald-500" : "bg-slate-300"} disabled:opacity-50`}
      >
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${on ? "left-[1.4rem]" : "left-0.5"}`} />
      </button>
      <span className="text-sm font-semibold">{on ? "Open: anyone with the link can create a student account" : "Closed: the sign-up page says to ask the admin"}</span>
      {err && <span className="text-sm text-rose-700">{err}</span>}
    </div>
  );
}
