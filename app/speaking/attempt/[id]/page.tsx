import { notFound } from "next/navigation";
import Link from "next/link";
import { getSpeakingAttempt, speakingInfo } from "@/lib/speaking";
import { loadRubric } from "@/lib/anthropic";
import { resolveEngine } from "@/lib/marker";
import { markerLabel } from "@/components/WritingMarkView";
import { speakingCopyPrompt } from "@/lib/prompts";
import { fmtDateTime } from "@/lib/time";
import { Band } from "@/components/ui";
import SpeakingWorkbench from "./SpeakingWorkbench";

export const dynamic = "force-dynamic";

export default async function SpeakingAttemptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mock?: string }> }) {
  const engine = await resolveEngine();
  const { id } = await params;
  const { mock } = await searchParams;
  let data;
  try {
    data = await getSpeakingAttempt(Number(id));
  } catch {
    notFound();
  }
  const { attempt, details } = data;
  const rubric = loadRubric("speaking");
  // Template with placeholders; client fills in its edited transcripts.
  const template = speakingCopyPrompt(rubric, { ...speakingInfo(details), parts: details.parts.map((p, i) => ({ ...p, transcript: `{{T${i}}}` })) });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h1">{attempt.title}</h1>
          <p className="muted">{fmtDateTime(attempt.createdAt)} · {Math.round((attempt.durationSec ?? 0) / 60)} min speaking</p>
        </div>
        <div className="flex items-center gap-3">
          <Band value={attempt.band} size="lg" />
          <div className="text-sm"><div className="font-semibold">Speaking band</div><span className="tag-estimate">estimate</span>{details.markedBy && <div className="text-xs text-slate-500">marked {markerLabel(details.markedBy)}</div>}</div>
        </div>
      </div>
      {mock && <Link href={`/mock/${mock}`} className="btn-primary">← Back to mock results</Link>}
      <SpeakingWorkbench attemptId={attempt.id} details={details} apiKey={engine.kind !== "copy"} engine={{ label: engine.label, wait: engine.wait, vision: engine.vision, note: engine.note }} promptTemplate={template} />
    </div>
  );
}
