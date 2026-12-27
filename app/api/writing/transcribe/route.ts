import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { transcribeHandwriting, NoApiKeyError } from "@/lib/marker";
import type { ImageInput } from "@/lib/anthropic";
import { getWritingAttempt } from "@/lib/writing";
import { updateAttempt } from "@/lib/data";
import { currentUserDir } from "@/lib/db";

export const maxDuration = 300;

/** multipart: attemptId, idx, photos[] (already downscaled JPEGs from the browser). Saves photos, then transcribes if an API key exists. */
export async function POST(req: Request) {
  const form = await req.formData();
  const attemptId = Number(form.get("attemptId"));
  const idx = Number(form.get("idx"));
  const files = form.getAll("photos").filter((f): f is File => f instanceof File).slice(0, 3);
  if (!files.length) return NextResponse.json({ error: "No photos uploaded" }, { status: 400 });
  const { details } = await getWritingAttempt(attemptId);
  const task = details.tasks[idx];
  if (!task) return NextResponse.json({ error: "bad task index" }, { status: 400 });

  const dir = path.join(await currentUserDir(), "uploads", String(attemptId));
  fs.mkdirSync(dir, { recursive: true });
  const images: ImageInput[] = [];
  const saved: string[] = [];
  for (const [i, f] of files.entries()) {
    const buf = Buffer.from(await f.arrayBuffer());
    const mediaType = (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(f.type) ? f.type : "image/jpeg") as ImageInput["mediaType"];
    const name = `t${task.task}-p${i + 1}.${mediaType.split("/")[1]}`;
    fs.writeFileSync(path.join(dir, name), buf);
    saved.push(`${attemptId}/${name}`);
    images.push({ mediaType, data: buf.toString("base64") });
  }
  task.photos = saved;
  await updateAttempt(attemptId, { details: details as unknown as Record<string, unknown> });

  try {
    const t = await transcribeHandwriting(images);
    task.answer = t.transcription;
    task.transcribed = true;
    task.legibilityNotes = t.legibilityNotes;
    await updateAttempt(attemptId, { details: details as unknown as Record<string, unknown> });
    return NextResponse.json({ ...t, photos: saved });
  } catch (e) {
    if (e instanceof NoApiKeyError) return NextResponse.json({ noApiKey: true, photos: saved });
    return NextResponse.json({ error: String((e as Error).message ?? e), photos: saved }, { status: 500 });
  }
}
