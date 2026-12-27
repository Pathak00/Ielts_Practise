import fs from "fs";
import path from "path";
import { currentUserDir } from "@/lib/db";

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  // only the signed-in user's own folder
  const base = path.join(await currentUserDir(), "uploads");
  const file = path.resolve(base, ...parts);
  if (!file.startsWith(base + path.sep) || !fs.existsSync(file)) return new Response("Not found", { status: 404 });
  const ext = path.extname(file).slice(1).toLowerCase();
  const types: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif", webm: "audio/webm", ogg: "audio/ogg", m4a: "audio/mp4" };
  return new Response(fs.readFileSync(file), { headers: { "Content-Type": types[ext] ?? "application/octet-stream" } });
}
