"use client";
import { useActionState } from "react";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import type { FormState } from "./actions";

export default function AuthForm({ mode, action, next }: { mode: "login" | "signup" | "admin"; action: (s: FormState, f: FormData) => Promise<FormState>; next?: string }) {
  const [state, formAction, pending] = useActionState(action, {});
  const signup = mode === "signup";
  const admin = mode === "admin";
  return (
    <form action={formAction} className="card space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <div>
        <label className="label" htmlFor="email">{admin ? "Username" : "Email"}</label>
        <input id="email" name="email" type={admin ? "text" : "email"} required autoComplete={admin ? "username" : "email"} autoCapitalize="none" spellCheck={false} className="input" defaultValue={state.email} />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <PasswordInput id="password" name="password" required minLength={signup ? 8 : undefined} autoComplete={signup ? "new-password" : "current-password"} className="input" />
        {signup && <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>}
      </div>
      {signup && (
        <div>
          <label className="label" htmlFor="confirm">Password again</label>
          <PasswordInput id="confirm" name="confirm" required minLength={8} autoComplete="new-password" className="input" />
        </div>
      )}
      {state.error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{state.error}</p>}
      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Please wait…" : signup ? "Create account" : admin ? "Sign in as admin" : "Sign in"}
      </button>
      <p className="text-center text-sm text-slate-600">
        {signup ? (
          <>Already have an account? <Link className="font-semibold text-indigo-700" href="/login">Sign in</Link></>
        ) : admin ? (
          <>Not an admin? <Link className="font-semibold text-indigo-700" href="/login">Student sign-in</Link></>
        ) : (
          <>New here? <Link className="font-semibold text-indigo-700" href="/signup">Create an account</Link></>
        )}
      </p>
    </form>
  );
}
