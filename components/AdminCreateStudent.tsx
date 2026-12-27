"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import PasswordInput from "@/components/PasswordInput";

/** Admin: create a student account. */
export default function AdminCreateStudent() {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: number; email: string } | null>(null);
  const router = useRouter();

  if (done)
    return (
      <div className="card space-y-3">
        <p className="text-emerald-700">✓ Student account created for <b>{done.email}</b>.</p>
        <p className="text-sm text-slate-600">Give them this email and the password you chose. They sign in on the normal sign-in page; the first time, they are asked for their exam date.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" onClick={() => { setDone(null); setEmail(""); setPw(""); setPw2(""); }}>+ Add another</button>
          <button type="button" className="btn-primary" onClick={() => router.push("/admin")}>Back to students</button>
        </div>
      </div>
    );

  return (
    <form
      className="card space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (pw !== pw2) return setErr("The two passwords are different.");
        setBusy(true);
        setErr(null);
        try {
          const r = await fetch("/api/admin/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: pw }) });
          const j = await r.json();
          if (!r.ok) throw new Error(j.error || "Failed");
          setDone({ id: j.id, email: j.email });
          router.refresh();
        } catch (e) {
          setErr(e instanceof Error ? e.message : String(e));
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="block">
        <span className="label">Student&apos;s email</span>
        <input className="input" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com" />
        <span className="mt-1 block text-xs text-slate-500">They sign in with this address.</span>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className="label">Password</span>
          <PasswordInput className="input" minLength={8} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </label>
        <label>
          <span className="label">Type it again</span>
          <PasswordInput className="input" minLength={8} required autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </label>
      </div>
      <p className="text-xs text-slate-500">At least 8 characters. Share it with the student privately.</p>
      {err && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</p>}
      <button className="btn-primary" disabled={busy}>{busy ? "Creating…" : "Create student account"}</button>
    </form>
  );
}
