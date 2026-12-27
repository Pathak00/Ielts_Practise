import Link from "next/link";
import { notFound } from "next/navigation";
import { getMock, previousMock } from "@/lib/mock";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
import { formatBand, type Section } from "@/lib/scoring";
import { typeLabel } from "@/lib/official";
import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import MockClock from "./MockClock";

export const dynamic = "force-dynamic";

const attemptHref = (section: Section, id: number, mock: number) =>
  section === "writing" ? `/writing/attempt/${id}?mock=${mock}` : section === "speaking" ? `/speaking/attempt/${id}?mock=${mock}` : null;

export default async function MockDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  let m;
  try {
    m = await getMock(id);
  } catch {
    notFound();
  }
  const { mock, steps, bands, overall, mistakes } = m;
  const done = mock.status === "done";
  const next = steps.find((s) => !s.done);
  const planned = steps.reduce((a, s) => a + s.minutes, 0);
  const prev = done ? await previousMock(id, mock.type) : null;
  const byType = new Map<string, number>();
  for (const x of mistakes) {
    const k = `${x.section}|${x.qType ?? "other"}`;
    byType.set(k, (byType.get(k) ?? 0) + 1);
  }
  const byReason = new Map<string, number>();
  for (const x of mistakes) if (x.reason) byReason.set(x.reason, (byReason.get(x.reason) ?? 0) + 1);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="h1 capitalize">{mock.type} mock</h1>
          <p className="muted">Started {fmtDateTime(mock.createdAt)}{mock.finishedAt ? ` · finished ${fmtDateTime(mock.finishedAt)}` : ""}</p>
        </div>
        {!done && <MockClock startedAt={mock.createdAt} plannedMin={planned} running={!done} />}
      </div>

      <ol className="space-y-2">
        {steps.map((s, i) => (
          <li key={s.key} className={`card flex flex-wrap items-center gap-3 ${next?.key === s.key ? "ring-2 ring-indigo-500" : ""}`}>
            <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${s.done ? "bg-emerald-100 text-emerald-800" : "bg-slate-100"}`}>{s.done ? "✓" : i + 1}</span>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{s.label} <span className="text-xs font-normal text-slate-500">· {s.minutes} min</span></div>
              {!s.done && <p className="text-sm text-slate-600">{s.note}</p>}
              {s.done && !s.marked && <p className="text-sm text-amber-700">Submitted — not marked yet.</p>}
            </div>
            {s.marked && <Band value={s.attempt!.band} size="sm" />}
            {s.marked && s.attempt!.approx && <span className="tag-drill">approx.</span>}
            {!s.done && next?.key === s.key && <Link className="btn-primary" href={s.href}>Start →</Link>}
            {s.done && attemptHref(s.section, s.attempt!.id, id) && (
              <Link className={s.marked ? "btn-secondary" : "btn-primary"} href={attemptHref(s.section, s.attempt!.id, id)!}>{s.marked ? "View" : "Mark now"}</Link>
            )}
          </li>
        ))}
      </ol>

      {steps.every((s) => s.done) && (
        <section className="card space-y-4">
          <h2 className="h2">Results</h2>
          {!done && <p className="text-sm text-amber-800">Mark the remaining section(s) above to complete the results.</p>}
          <div className="flex flex-wrap items-end gap-6">
            {steps.map((s) => (
              <div key={s.key} className="text-center">
                <div className="text-xs uppercase text-slate-500">{s.section}</div>
                <Band value={bands[s.section] ?? null} />
                {prev?.bands[s.section] !== undefined && bands[s.section] !== undefined && (
                  <div className={`text-xs ${bands[s.section]! - prev.bands[s.section]! >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                    {bands[s.section]! - prev.bands[s.section]! >= 0 ? "▲" : "▼"} {formatBand(Math.abs(bands[s.section]! - prev.bands[s.section]!))} vs last
                  </div>
                )}
              </div>
            ))}
            {overall && (
              <div className="text-center">
                <div className="text-xs uppercase text-slate-500">Overall*</div>
                <Band value={overall.band} size="lg" />
              </div>
            )}
          </div>
          {overall && <p className="text-xs text-slate-500">* Overall uses this mock&apos;s L/R/W plus your latest Speaking estimate. Writing/Speaking are estimates.</p>}
          {mock.type === "mini" && <p className="text-xs text-slate-500">Mini mock: Reading is a drill (approx., not score-predictive); Writing and Speaking are estimates. No overall band is given.</p>}
          {prev && <p className="text-sm">Compared with your previous {mock.type} mock on {fmtDateTime(prev.mock.createdAt)}.</p>}
          {mistakes.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <h3 className="mb-1 font-semibold">Mistakes by question type</h3>
                <ul className="text-sm">
                  {[...byType.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => {
                    const [sec, t] = k.split("|");
                    return <li key={k} className="flex justify-between"><span><span className="uppercase text-slate-500">{sec[0]}</span> · {typeLabel(sec, t, READING_TYPE_LABELS)}</span><b>{n}</b></li>;
                  })}
                </ul>
              </div>
              {byReason.size > 0 && (
                <div>
                  <h3 className="mb-1 font-semibold">Why you lost marks</h3>
                  <ul className="text-sm">{[...byReason.entries()].sort((a, b) => b[1] - a[1]).map(([r, n]) => <li key={r} className="flex justify-between"><span className="capitalize">{r}</span><b>{n}</b></li>)}</ul>
                </div>
              )}
            </div>
          )}
          <Link href="/tracker/mistakes" className="btn-secondary">Review these mistakes</Link>
        </section>
      )}
    </div>
  );
}
