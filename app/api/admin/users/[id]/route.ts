import { NextResponse } from "next/server";
import { isAdmin, getPrisma } from "@/lib/db";
import { AuthError, setEmail, setPassword } from "@/lib/auth";

/** Admin: change a student's email or set a new password. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Admins only." }, { status: 403 });
  const id = Number((await ctx.params).id);
  const target = Number.isInteger(id) ? await getPrisma().user.findUnique({ where: { id }, select: { role: true } }) : null;
  if (!target || target.role !== "student") return NextResponse.json({ error: "No such student account." }, { status: 404 });
  const b = (await req.json().catch(() => ({}))) as { email?: unknown; password?: unknown };
  try {
    if (typeof b.email === "string") return NextResponse.json({ ok: true, email: await setEmail(id, b.email) });
    if (typeof b.password === "string") {
      await setPassword(id, b.password);
      return NextResponse.json({ ok: true });
    }
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }
  return NextResponse.json({ error: "Nothing to change." }, { status: 400 });
}
