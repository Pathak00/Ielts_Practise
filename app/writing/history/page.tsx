import Link from "next/link";
import { attemptsList } from "@/lib/data";
import type { WritingDetails } from "@/lib/writing";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
import { PageHeader } from "@/components/page";

export const dynamic = "force-dynamic";

export default async function WritingHistory() {
  const rows = await attemptsList("writing");
  return (
    <div className="space-y-4">
      <PageHeader title="My essays & feedback" back={{ href: "/writing", label: "Writing" }} subtitle="Every essay you have written, with its marks." />
      <p className="muted">For a rewrite session: open your latest marked attempt, read the top errors and the Band 8 paragraph, then rewrite the whole essay by hand applying them.</p>
      {rows.length === 0 && <p className="muted">No attempts yet.</p>}
      <ul className="space-y-2">
        {rows.map((a) => {
          const d = a.details as unknown as WritingDetails;
          const marked = d.tasks.filter((t) => t.mark).length;
          return (
            <li key={a.id}>
              <Link href={`/writing/attempt/${a.id}`} className="card flex items-center gap-3 hover:bg-slate-50">
                <Band value={a.band} size="sm" />
                <div className="flex-1 text-sm">
                  <div className="font-medium">{a.title} <span className="text-xs text-slate-500">({d.mode === "hand" ? "handwritten" : "typed"}{a.kind === "mock" ? ", mock" : a.kind === "coached" ? ", with help" : ""})</span></div>
                  <div className="text-xs text-slate-500">{fmtDateTime(a.createdAt)} · {marked}/{d.tasks.length} marked</div>
                </div>
                {marked < d.tasks.length && <span className="tag bg-amber-100 text-amber-800">needs marking</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
