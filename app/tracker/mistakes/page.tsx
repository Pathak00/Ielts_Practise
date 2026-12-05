import Link from "next/link";
import { and, asc, desc, eq, type SQL } from "drizzle-orm";
import { getDb, schema } from "@/lib/db";
import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { typeLabel } from "@/lib/official";
import { fmtDate } from "@/lib/time";
import MistakeReview from "./MistakeReview";

export const dynamic = "force-dynamic";

export default async function MistakesPage({ searchParams }: { searchParams: Promise<{ section?: string; reason?: string; type?: string; review?: string }> }) {
  const sp = await searchParams;
  const db = getDb();
  const conds: SQL[] = [];
  if (sp.section) conds.push(eq(schema.mistakes.section, sp.section));
  if (sp.reason) conds.push(eq(schema.mistakes.reason, sp.reason));
  if (sp.type) conds.push(eq(schema.mistakes.qType, sp.type));
  const where = conds.length ? and(...conds) : undefined;
  const rows = db.select().from(schema.mistakes).where(where).orderBy(desc(schema.mistakes.createdAt)).limit(500).all();
  const all = db.select({ section: schema.mistakes.section, reason: schema.mistakes.reason, qType: schema.mistakes.qType }).from(schema.mistakes).all();
  const reasons = [...new Set(all.map((r) => r.reason).filter(Boolean))] as string[];
  const types = [...new Set(all.filter((r) => !sp.section || r.section === sp.section).map((r) => r.qType).filter(Boolean))] as string[];
  const label = (section: string, t: string | null) => (t ? typeLabel(section, t, READING_TYPE_LABELS) : "—");
  const q = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/tracker/mistakes${p.size ? "?" + p : ""}`;
  };

  if (sp.review) {
    const queue = db.select().from(schema.mistakes).where(where).orderBy(asc(schema.mistakes.reviewed), desc(schema.mistakes.createdAt)).limit(30).all();
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center justify-between"><h1 className="h1">Review mistakes</h1><Link className="btn-secondary" href={q({ review: undefined })}>Back to log</Link></div>
        <MistakeReview items={queue.map((m) => ({ ...m, typeLabel: label(m.section, m.qType) }))} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">Mistake log</h1>
        <div className="flex gap-2">
          <Link className="btn-primary" href={q({ review: "1" })}>🔁 Review mistakes</Link>
          <Link className="btn-secondary" href="/tracker">Tracker</Link>
        </div>
      </div>
      <div className="card flex flex-wrap gap-4 text-sm">
        <div className="flex flex-wrap items-center gap-1">
          <span className="label mb-0 mr-1">Section</span>
          {["", "listening", "reading", "writing", "speaking"].map((s) => (
            <Link key={s} href={q({ section: s || undefined, type: undefined })} className={`tag ${(sp.section ?? "") === s ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>{s || "All"}</Link>
          ))}
        </div>
        {reasons.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="label mb-0 mr-1">Reason</span>
            <Link href={q({ reason: undefined })} className={`tag ${!sp.reason ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>All</Link>
            {reasons.map((r) => <Link key={r} href={q({ reason: r })} className={`tag ${sp.reason === r ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>{r}</Link>)}
          </div>
        )}
        {types.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="label mb-0 mr-1">Type</span>
            <Link href={q({ type: undefined })} className={`tag ${!sp.type ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>All</Link>
            {types.slice(0, 20).map((t) => <Link key={t} href={q({ type: t })} className={`tag ${sp.type === t ? "bg-indigo-600 text-white" : "bg-slate-100"}`}>{label(sp.section ?? "reading", t)}</Link>)}
          </div>
        )}
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
            <tr><th className="p-2">Date</th><th className="p-2">Section</th><th className="p-2">Type</th><th className="p-2">My answer</th><th className="p-2">Correct</th><th className="p-2">Reason</th><th className="p-2">Source</th></tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr><td colSpan={7} className="p-4 text-center text-slate-500">No mistakes logged{conds.length ? " for this filter" : " yet"}.</td></tr>}
            {rows.map((m) => (
              <tr key={m.id} className="border-t border-slate-100 align-top">
                <td className="whitespace-nowrap p-2 text-xs">{fmtDate(m.createdAt.slice(0, 10))}</td>
                <td className="p-2 capitalize">{m.section}</td>
                <td className="p-2 text-xs">{label(m.section, m.qType)}</td>
                <td className="p-2 text-red-700">{m.myAnswer || "—"}</td>
                <td className="p-2 text-emerald-700">{m.correctAnswer}</td>
                <td className="p-2 text-xs">{m.reason ?? ""}{m.note ? <div className="text-slate-500">{m.note}</div> : null}</td>
                <td className="p-2 text-xs text-slate-500">{m.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
