import { headers } from "next/headers";
import { recentSignups, requireAdmin } from "@/lib/admin";
import { getAiSettings } from "@/lib/settings";
import { getPrisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { CopyButton } from "@/components/ui";
import SignupToggle from "@/components/SignupToggle";
import { fmtDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminSignupsPage() {
  await requireAdmin();
  const [app, recent, total] = await Promise.all([getAiSettings(), recentSignups(30), getPrisma().user.count({ where: { role: "student" } })]);
  const h = await headers();
  const link = `${(h.get("x-forwarded-proto") ?? "http").split(",")[0]}://${h.get("x-forwarded-host") ?? h.get("host")}/signup`;
  const week = recent.filter((u) => Date.parse(u.createdAt) > Date.now() - 7 * 86_400_000).length;
  return (
    <div className="space-y-4">
      <PageHeader title="Sign-ups" subtitle="Who joined recently, and whether new students can create accounts." />
      <div className="grid grid-cols-3 gap-3 text-center">
        <div className="card py-3"><div className="text-2xl font-bold">{week}</div><div className="text-xs text-slate-500">last 7 days</div></div>
        <div className="card py-3"><div className="text-2xl font-bold">{recent.length}</div><div className="text-xs text-slate-500">last 30 days</div></div>
        <div className="card py-3"><div className="text-2xl font-bold">{total}</div><div className="text-xs text-slate-500">students in total</div></div>
      </div>
      <section className="card space-y-3">
        <h2 className="h2">New sign-ups</h2>
        <SignupToggle open={app.signupsOpen} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-600">Sign-up link to share:</span>
          <code className="rounded bg-slate-100 px-2 py-1">{link}</code>
          <CopyButton text={link} label="Copy link" />
        </div>
      </section>
      <section className="card space-y-2">
        <h2 className="h2">Joined in the last 30 days</h2>
        {recent.length === 0 ? (
          <p className="muted">Nobody yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {recent.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="font-medium">{u.email}</span>
                <span className="flex items-center gap-3 text-slate-500">
                  {fmtDateTime(u.createdAt)}
                  <a href={`/admin/users/${u.id}`} className="font-semibold text-indigo-700">Manage →</a>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
