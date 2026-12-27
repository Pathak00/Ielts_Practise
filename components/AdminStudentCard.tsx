"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import ResetProgress from "@/components/ResetProgress";
import PasswordInput from "@/components/PasswordInput";

type Row = { id: number; email: string };

/** Admin actions for one student, one card each: sign-in email, password, scores. */
export default function AdminStudentCard({ u }: { u: Row }) {
  const [email, setEmail] = useState(u.email);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState<"email" | "password" | null>(null);
  const [msg, setMsg] = useState<{ k: "email" | "password"; ok: boolean; text: string } | null>(null);
  const router = useRouter();

  const send = async (k: "email" | "password", body: object, done: string) => {
    setBusy(k);
    setMsg(null);
    try {
      const r = await fetch(`/api/admin/users/${u.id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Failed");
      setMsg({ k, ok: true, text: done });
      setPw("");
      setPw2("");
      router.refresh();
    } catch (e) {
      setMsg({ k, ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };
  const note = (k: "email" | "password") => msg?.k === k && <p className={`text-sm ${msg.ok ? "text-emerald-700" : "text-rose-700"}`}>{msg.ok ? "✓ " : ""}{msg.text}</p>;

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <div>
          <h2 className="h2">✉️ Sign-in email</h2>
          <p className="muted">The address this student signs in with.</p>
        </div>
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); send("email", { email }, "Email changed. They sign in with the new address from now on."); }}>
          <label className="min-w-[240px] flex-1">
            <span className="label">Email</span>
            <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <button className="btn-primary" disabled={busy !== null || email.trim().toLowerCase() === u.email}>{busy === "email" ? "Saving…" : "Save email"}</button>
        </form>
        {note("email")}
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="h2">🔑 New password</h2>
          <p className="muted">For a student who forgot theirs. Setting it signs them out on every device; tell them the new password.</p>
        </div>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (pw !== pw2) return setMsg({ k: "password", ok: false, text: "The two passwords are different." }); send("password", { password: pw }, "New password set and the student signed out everywhere."); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              <span className="label">New password</span>
              <PasswordInput className="input" minLength={8} required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
            </label>
            <label>
              <span className="label">Type it again</span>
              <PasswordInput className="input" minLength={8} required autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </label>
          </div>
          <p className="text-xs text-slate-500">At least 8 characters.</p>
          <button className="btn-primary" disabled={busy !== null}>{busy === "password" ? "Setting…" : "Set password"}</button>
        </form>
        {note("password")}
      </section>

      <section className="card space-y-3">
        <div>
          <h2 className="h2">↺ Scores</h2>
          <p className="muted">Wipe one skill or everything so the student can start again. This cannot be undone.</p>
        </div>
        <ResetProgress userId={u.id} email={u.email} />
      </section>
    </div>
  );
}
