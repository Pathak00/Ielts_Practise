"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthError, createUser, endSession, startSession, verifyLogin } from "@/lib/auth";
import { getSettings, saveSettings } from "@/lib/settings";
import { runAsUser } from "@/lib/db";
import { todayKTM } from "@/lib/time";

export type FormState = { error?: string; email?: string };

/** Only same-site paths, so a crafted link cannot send someone elsewhere after signing in. */
function safeNext(v: FormDataEntryValue | null): string {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/\\") ? s : "/";
}

async function isHttps() {
  const h = await headers();
  return (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() === "https";
}

export async function signIn(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  try {
    const user = await verifyLogin(email, String(form.get("password") ?? ""));
    await startSession(user.id, await isHttps());
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message, email };
    throw e;
  }
  redirect(safeNext(form.get("next")));
}

export async function signUp(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");
  if (password !== String(form.get("confirm") ?? "")) return { error: "The two passwords are different.", email };
  try {
    const user = await createUser(email, password);
    await startSession(user.id, await isHttps());
    // the 30-day plan starts today unless an exam date is set on the next screen
    await runAsUser(user.id, async () => {
      if (!(await getSettings()).planStart) await saveSettings({ planStart: todayKTM() });
    });
  } catch (e) {
    if (e instanceof AuthError) return { error: e.message, email };
    throw e;
  }
  redirect("/welcome");
}

export async function signOut() {
  await endSession();
  redirect("/login");
}

/** Welcome screen: save the exam date, or skip if no exam is booked yet. */
export async function setExamDate(form: FormData) {
  const skip = form.get("skip") === "1";
  const date = String(form.get("examDate") ?? "");
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= todayKTM();
  await saveSettings({ examAsked: true, ...(skip ? {} : valid ? { examDate: date } : {}) });
  if (!skip && !valid) redirect("/welcome?error=date");
  redirect("/");
}
