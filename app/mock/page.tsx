import Link from "next/link";
import { listMocks } from "@/lib/mock";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";

export const dynamic = "force-dynamic";

export default function MockPage() {
  const mocks = listMocks();
  return (
    <div className="space-y-4">
      <h1 className="h1">Mock tests</h1>
      <div className="grid gap-4 md:grid-cols-2">
        <form method="post" action="/mock/new?type=full" className="card space-y-2">
          <h2 className="h2">Full mock · ~2 h 45 min</h2>
          <p className="text-sm">Official Listening → official Reading → handwritten Writing (Task 1 + 2), back to back with one running clock, as on test day. Writing is marked at the end. L/R bands come from the official tests, so they are score-predictive.</p>
          <button className="btn-primary">Start full mock</button>
        </form>
        <form method="post" action="/mock/new?type=mini" className="card space-y-2">
          <h2 className="h2">Mini mock · ~65 min</h2>
          <p className="text-sm">One drill Reading passage (20 min) + Writing Task 2 (40 min) + Speaking Part 2. Good for a weekday night. <span className="tag-drill">Drill</span> Reading here is not score-predictive.</p>
          <button className="btn-primary">Start mini mock</button>
        </form>
      </div>
      <section className="card">
        <h2 className="h2 mb-2">Previous mocks</h2>
        {mocks.length === 0 ? (
          <p className="muted">No mocks yet. Mock week starts 10 days before the exam.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {mocks.map((m) => (
              <li key={m.id}>
                <Link href={`/mock/${m.id}`} className="flex flex-wrap items-center gap-3 py-2 text-sm hover:text-blue-700">
                  <span className="w-12 font-semibold capitalize">{m.type}</span>
                  <span className="w-36 text-slate-500">{fmtDateTime(m.createdAt)}</span>
                  {(["listening", "reading", "writing", "speaking"] as const).map((s) => m.bands[s] !== undefined && (
                    <span key={s} className="flex items-center gap-1"><span className="text-xs uppercase text-slate-500">{s[0]}</span><Band value={m.bands[s]!} size="sm" /></span>
                  ))}
                  {m.overall && <span className="ml-auto flex items-center gap-1 font-semibold">Overall <Band value={m.overall.band} size="sm" /></span>}
                  {m.status !== "done" && <span className="ml-auto tag bg-amber-100 text-amber-800">in progress {m.progress}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
