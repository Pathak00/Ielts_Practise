import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/db";
import { saveAiSettings, type AiSettings } from "@/lib/settings";

/** Admin: app-wide AI marking options. */
export async function POST(req: Request) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const b = (await req.json().catch(() => ({}))) as Partial<AiSettings>;
  const patch: Partial<AiSettings> = {};
  if (b.engine && ["auto", "claude", "ollama", "copy"].includes(b.engine)) patch.engine = b.engine;
  if (b.model && ["claude-opus-5-5", "claude-sonnet-5-5"].includes(b.model)) patch.model = b.model;
  if (typeof b.signupsOpen === "boolean") patch.signupsOpen = b.signupsOpen;
  if (typeof b.ollamaModel === "string" && /^[\w.:\/-]{1,80}$/.test(b.ollamaModel)) patch.ollamaModel = b.ollamaModel;
  return NextResponse.json({ settings: await saveAiSettings(patch) });
}
