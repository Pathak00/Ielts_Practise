import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader, BandBadge } from "@/components/page";
import { Visual } from "@/components/charts";
import { currentUserId } from "@/lib/db";
import { WRITING_CRITERIA } from "@/lib/content-schemas";
import { resolvedSamples, criterionNames } from "@/lib/samples";

export default async function SamplePage({ params }: { params: Promise<{ id: string }> }) {
  await currentUserId(); // students only: admins are sent to /admin
  const { id } = await params;
  const all = resolvedSamples();
  const i = all.findIndex((s) => s.sample.id === id);
  if (i < 0) notFound();
  const s = all[i];
  const prev = all[i - 1];
  const next = all[i + 1];
  const names = criterionNames(s.task);
  const min = s.task === 1 ? 150 : 250;
  const practise = `/writing/exam?${s.task === 1 ? "t1" : "t2"}=${s.question.id}`;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <PageHeader
        eyebrow={`Task ${s.task} · ${s.typeLabel}`}
        title={s.task === 1 ? s.question.title : `${s.typeLabel} essay`}
        back={{ href: "/writing/samples", label: "High-band samples" }}
      />

      <section className="card space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">The question</h2>
        <p className="text-[15px] leading-relaxed text-slate-800">{s.question.prompt}</p>
        {s.task === 1 && (
          <div className="rounded-lg border border-slate-200 p-2">
            <Visual data={s.question.data} title={s.question.title} />
          </div>
        )}
        <p className="muted">{s.task === 1 ? "Write at least 150 words. Spend about 20 minutes." : "Write at least 250 words. Spend about 40 minutes."}</p>
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Sample answer</h2>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              {s.words} words <span className="text-slate-400">(minimum {min})</span>
            </span>
            <BandBadge band={s.sample.band} />
          </div>
        </div>
        <div className="space-y-3 text-[15px] leading-relaxed text-slate-900">
          {s.text.split(/\n\s*\n/).map((p, k) => (
            <p key={k}>{p}</p>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="h2">Why it scores high</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {WRITING_CRITERIA.map((c) => (
            <div key={c} className="card space-y-1.5">
              <h3 className="font-semibold">{names[c]}</h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {s.sample.notes[c].map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <b>Try this technique:</b> {s.sample.tip}
        </p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
        <Link href={practise} className="btn-primary">Write this question yourself →</Link>
        <div className="flex gap-2 text-sm">
          {prev && <Link href={`/writing/samples/${prev.sample.id}`} className="btn-secondary">← {prev.typeLabel}</Link>}
          {next && <Link href={`/writing/samples/${next.sample.id}`} className="btn-secondary">{next.typeLabel} →</Link>}
        </div>
      </div>
    </div>
  );
}
