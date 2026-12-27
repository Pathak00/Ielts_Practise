import Link from "next/link";
import { latestBands } from "@/lib/data";
import { dueCount } from "@/lib/vocab";
import { formatBand } from "@/lib/scoring";
import { PageHeader } from "@/components/page";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function PracticeHub() {
  const { bands } = await latestBands();
  const due = await dueCount();
  const computer = (await getSettings()).testFormat !== "paper";
  const skills = [
    { href: "/writing", icon: "✍️", name: "Writing", desc: computer ? "Type an essay or a chart report on the computer-test screen, then get it marked." : "Write an essay or a chart report on paper, then get it marked.", band: bands.writing?.band },
    { href: "/reading", icon: "📖", name: "Reading", desc: "Timed passages in the computer-test layout, by question type.", band: bands.reading?.band },
    { href: "/listening", icon: "🎧", name: "Listening", desc: "Mark an official test, or practise spelling names and numbers.", band: bands.listening?.band },
    { href: "/speaking", icon: "🎤", name: "Speaking", desc: "The app asks the questions, records you and checks your answers.", band: bands.speaking?.band },
  ];
  return (
    <div>
      <PageHeader title="Practise" subtitle="Choose a skill. Each one starts with a single button. You can pick a specific question later." />
      <div className="grid gap-4 sm:grid-cols-2">
        {skills.map((s) => (
          <Link key={s.href} href={s.href} className="card-link flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-3xl">{s.icon}</span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">{s.name}</h2>
                {s.band !== undefined && <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">Band {formatBand(s.band)}</span>}
              </div>
              <p className="mt-1 text-sm text-slate-600">{s.desc}</p>
            </div>
          </Link>
        ))}
      </div>
      <Link href="/vocab" className="card-link mt-4 flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-3xl">🗂️</span>
        <div className="flex-1">
          <h2 className="text-lg font-semibold">Vocabulary</h2>
          <p className="text-sm text-slate-600">Flashcards that come back just before you forget them.</p>
        </div>
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800">{due} due</span>
      </Link>
    </div>
  );
}
