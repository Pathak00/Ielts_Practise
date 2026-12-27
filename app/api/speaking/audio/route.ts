import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { currentUserDir } from "@/lib/db";
import { getSpeakingAttempt } from "@/lib/speaking";
import { updateAttempt } from "@/lib/data";

/** multipart: attemptId, idx, audio (webm/ogg/mp4 blob from MediaRecorder) */
export async function POST(req: Request) {
  const form = await req.formData();
  const id = Number(form.get("attemptId"));
  const idx = Number(form.get("idx"));
  const file = form.get("audio");
  if (!(file instanceof File)) return NextResponse.json({ error: "no audio" }, { status: 400 });
  const { details } = await getSpeakingAttempt(id);
  const ext = file.type.includes("mp4") ? "m4a" : file.type.includes("ogg") ? "ogg" : "webm";
  const dir = path.join(await currentUserDir(), "uploads", String(id));
  fs.mkdirSync(dir, { recursive: true });
  const name = `part${details.parts[idx]?.part ?? idx}-${idx}.${ext}`;
  fs.writeFileSync(path.join(dir, name), Buffer.from(await file.arrayBuffer()));
  if (details.parts[idx]) details.parts[idx].audio = `${id}/${name}`;
  await updateAttempt(id, { details: details as unknown as Record<string, unknown> });
  return NextResponse.json({ ok: true });
}
