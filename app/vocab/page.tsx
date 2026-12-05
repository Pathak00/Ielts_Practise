import { getQueue, vocabStats, NEW_PER_DAY } from "@/lib/vocab";
import VocabReview from "./VocabReview";

export const dynamic = "force-dynamic";

const TOPIC_LABEL: Record<string, string> = {
  education: "Education", technology: "Technology", environment: "Environment", health: "Health", work: "Work", urbanisation: "Urbanisation",
  crime: "Crime", globalisation: "Globalisation", media: "Media", government_spending: "Government spending", task1_trends: "Task 1 trends & comparisons", linking: "Linking devices", upgrade: "From your feedback",
};

export default async function VocabPage({ searchParams }: { searchParams: Promise<{ topic?: string }> }) {
  const { topic } = await searchParams;
  const queue = getQueue(topic);
  const stats = vocabStats();
  return (
    <div className="space-y-4">
      <h1 className="h1">Vocabulary</h1>
      <p className="muted">Spaced repetition (SM-2). Due reviews first, then up to {NEW_PER_DAY} new words a day. Upgrades suggested by your Writing/Speaking marking are added automatically.</p>
      <VocabReview cards={queue.map((c) => ({ id: c.id, word: c.word, meaning: c.meaning, collocations: c.collocations ?? [], example: c.example ?? "", topic: TOPIC_LABEL[c.topic ?? ""] ?? c.topic ?? "", isNew: c.due === null }))} />
      <section className="card">
        <h2 className="h2 mb-2">Topic sets</h2>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {stats.map((s) => (
            <a key={s.topic} href={`/vocab?topic=${s.topic}`} className={`rounded-lg border p-2 text-sm hover:bg-slate-50 ${topic === s.topic ? "border-blue-500" : "border-slate-200"}`}>
              <div className="flex justify-between"><b>{TOPIC_LABEL[s.topic ?? ""] ?? s.topic}</b><span className="text-xs text-slate-500">{s.learned}/{s.total} learned</span></div>
              <div className="mt-1 h-1.5 rounded bg-slate-100"><div className="h-1.5 rounded bg-emerald-500" style={{ width: `${(s.learned / s.total) * 100}%` }} /></div>
            </a>
          ))}
        </div>
        {topic && <a href="/vocab" className="mt-2 inline-block text-sm text-blue-700">Show all topics</a>}
      </section>
    </div>
  );
}
