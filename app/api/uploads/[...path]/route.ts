import fs from "fs";
import path from "path";
import { DATA_DIR } from "@/lib/db";

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params;
  const base = path.join(DATA_DIR, "uploads");
  const file = path.resolve(base, ...parts);
  if (!file.startsWith(base) || !fs.existsSync(file)) return new Response("Not found", { status: 404 });
  const ext = path.extname(file).slice(1);
  return new Response(fs.readFileSync(file), { headers: { "Content-Type": `image/${ext === "jpg" ? "jpeg" : ext}` } });
}
