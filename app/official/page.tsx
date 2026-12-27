import { getOfficialSources } from "@/lib/content";
import { getSettings } from "@/lib/settings";
import { attemptsList } from "@/lib/data";
import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
import OfficialEntry from "./OfficialEntry";
import LocalAudio from "./LocalAudio";
import { PageHeader } from "@/components/page";

export const dynamic = "force-dynamic";

export default async function OfficialPage({ searchParams }: { searchParams: Promise<{ section?: string; mock?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const sources = getOfficialSources().filter((x) => x.body === "any" || x.body === s.bookingBody);
  const section = sp.section === "reading" ? "reading" : "listening";
  const recent = [...await attemptsList("listening", 10), ...await attemptsList("reading", 10)].filter((a) => a.kind !== "drill").sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 8);
  return (
    <div className="space-y-4">
      <PageHeader title="Mark an official test" back={{ href: "/practice", label: "Practise" }} subtitle="Enter the answers you wrote and the official answer key. You get your raw score, your band and the question types you lose marks on." />
      <p className="muted">
        For tests from a book or website you own. Answer here, then type the official answer key to get marked. The app&apos;s own tests are on the Listening and Reading pages.
      </p>
      {section === "listening" && <LocalAudio />}
      <OfficialEntry sources={sources} initialSection={section} readingLabels={READING_TYPE_LABELS} mockId={sp.mock ? Number(sp.mock) : undefined} />
      {recent.length > 0 && (
        <section className="card">
          <h2 className="h2 mb-2">Recent official results</h2>
          <ul className="space-y-1.5">
            {recent.map((a) => (
              <li key={a.id} className="flex items-center gap-3 text-sm">
                <Band value={a.band} size="sm" />
                <span className="flex-1 capitalize">{a.section} · {a.title}</span>
                <span className="text-slate-500">{a.raw}/40 · {fmtDateTime(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
