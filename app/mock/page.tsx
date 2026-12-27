import Link from "next/link";
import { listMocks } from "@/lib/mock";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
import { PageHeader, ActionCard } from "@/components/page";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function MockPage() {
  const mocks = await listMocks();
  const computer = (await getSettings()).testFormat !== "paper";
  return (
    <div className="space-y-6">
      <PageHeader title="Mock tests" subtitle="A mock is a practice exam under real timing. Your results are compared with your last mock, so you can see what improved." />
      <div className="grid gap-4 md:grid-cols-2">
        <ActionCard post href="/mock/new?type=full" icon="🏁" title="Full mock exam" meta="about 2 h 45 min" highlight cta="Start full mock">
          Listening, then Reading, then Writing {computer ? "typed on screen" : "on paper"}, back to back like exam day. Everything runs inside the app.
        </ActionCard>
        <ActionCard post href="/mock/new?type=mini" icon="⚡" title="Mini mock" meta="about 65 min" cta="Start mini mock">
          One Reading passage, one essay and one 2-minute talk. Good for a weekday evening.
        </ActionCard>
      </div>
      <section className="card">
        <h2 className="h2 mb-2">Your past mocks</h2>
        {mocks.length === 0 ? (
          <p className="muted">No mocks yet. Mock week starts 10 days before the exam.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {mocks.map((m) => (
              <li key={m.id}>
                <Link href={`/mock/${m.id}`} className="flex flex-wrap items-center gap-3 py-2 text-sm hover:text-indigo-700">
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
