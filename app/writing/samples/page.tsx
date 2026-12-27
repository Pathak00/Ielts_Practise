import Link from "next/link";
import { PageHeader, SectionTitle, BandBadge } from "@/components/page";
import { currentUserId } from "@/lib/db";
import { resolvedSamples, type ResolvedSample } from "@/lib/samples";

export default async function SamplesPage() {
  await currentUserId(); // students only: admins are sent to /admin
  const all = resolvedSamples();
  const t1 = all.filter((s) => s.task === 1);
  const t2 = all.filter((s) => s.task === 2);

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        title="High-band samples"
        back={{ href: "/writing", label: "Writing" }}
        subtitle="Model answers written to a Band 8–9 standard for every Academic Task 1 chart type and every Task 2 essay type. Each one explains, criterion by criterion, why it scores high. Read one, then try the same question yourself."
      />

      <section>
        <SectionTitle hint="20 minutes · at least 150 words">Task 1 reports</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">{t1.map((s) => <SampleCard key={s.sample.id} s={s} />)}</div>
      </section>

      <section>
        <SectionTitle hint="40 minutes · at least 250 words">Task 2 essays</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">{t2.map((s) => <SampleCard key={s.sample.id} s={s} />)}</div>
      </section>

      <p className="muted">Bands are estimates. Examiners mark on the official descriptors, and even a Band 9 answer can be written many different ways, so use these to learn techniques, not to memorise sentences.</p>
    </div>
  );
}

function SampleCard({ s }: { s: ResolvedSample }) {
  return (
    <Link href={`/writing/samples/${s.sample.id}`} className="card group flex flex-col gap-2 hover:border-indigo-300">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-indigo-700">{s.typeLabel}</span>
        <BandBadge band={s.sample.band} />
      </div>
      <p className="line-clamp-2 text-sm text-slate-800 group-hover:text-indigo-700">{s.title}</p>
      <div className="mt-auto flex items-center justify-between text-xs text-slate-500">
        <span>{s.words} words</span>
        <span className="font-semibold text-indigo-700">Read →</span>
      </div>
    </Link>
  );
}
