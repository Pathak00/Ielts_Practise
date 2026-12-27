import { notFound } from "next/navigation";
import Link from "next/link";
import { getWritingAttempt, taskInfo } from "@/lib/writing";
import { loadRubric } from "@/lib/anthropic";
import { resolveEngine } from "@/lib/marker";
import { getTask1, getTask2 } from "@/lib/content";
import { writingCopyPrompt, rewriteCopyPrompt } from "@/lib/prompts";
import { fmtDateTime } from "@/lib/time";
import { formatBand } from "@/lib/scoring";
import { Band } from "@/components/ui";
import AttemptWorkbench from "./AttemptWorkbench";

export const dynamic = "force-dynamic";

export default async function AttemptPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mock?: string }> }) {
  const engine = await resolveEngine();
  const { id } = await params;
  const { mock } = await searchParams;
  let data;
  try {
    data = await getWritingAttempt(Number(id));
  } catch {
    notFound();
  }
  const { attempt, details } = data;
  const rubrics = { 1: loadRubric("writing-task1"), 2: loadRubric("writing-task2") };
  const tasks = details.tasks.map((t) => {
    const info = taskInfo(t);
    const content = t.task === 1 ? getTask1().find((x) => x.id === t.contentId) : getTask2().find((x) => x.id === t.contentId);
    return {
      ...t,
      promptText: info.promptText,
      // base prompt with a placeholder; the client swaps in the current answer text
      copyPromptTemplate: writingCopyPrompt(rubrics[t.task], info, "{{ANSWER}}", details.mode === "hand"),
      copyPromptPhotos: writingCopyPrompt(rubrics[t.task], info, "", details.mode === "hand"),
      rewritePromptTemplate: rewriteCopyPrompt(rubrics[t.task], info, "{{ANSWER}}"),
      needsModel: !!info.wantModelAnswer,
      // The Task 1 chart, drawn as in the exam (built-in questions). Book charts are only in the book.
      visual: t.task === 1 && content && "data" in content ? content.data : undefined,
      visualTitle: content && "title" in content ? content.title : undefined,
      bookRef: /^CAM(\d+)-T(\d)/.test(t.contentId) ? t.contentId.replace(/^CAM(\d+)-T(\d).*/, "Cambridge IELTS $1, Test $2") : undefined,
      model: content && "modelAnswer" in content ? content.modelAnswer : undefined,
      overview: content && "overview" in content ? content.overview : undefined,
    };
  });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="h1">Writing attempt #{attempt.id}</h1>
          <p className="muted">
            {fmtDateTime(attempt.createdAt)} · {details.mode === "hand" ? "handwritten" : "typed"} · {Math.round((attempt.durationSec ?? 0) / 60)} min
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Band value={attempt.band} size="lg" />
          <div className="text-sm">
            <div className="font-semibold">Writing band</div>
            <span className="tag-estimate">estimate{attempt.approx ? " · single task" : ""}</span>
            {attempt.band !== null && details.tasks.length === 2 && <div className="text-xs text-slate-500">(T1 + 2×T2) / 3 → {formatBand(attempt.band)}</div>}
          </div>
        </div>
      </div>
      {mock && <Link href={`/mock/${mock}`} className="btn-primary">← Back to mock results</Link>}
      <AttemptWorkbench attemptId={attempt.id} mode={details.mode} tasks={tasks} apiKey={engine.kind !== "copy"} engine={{ label: engine.label, wait: engine.wait, vision: engine.vision, note: engine.note }} />
    </div>
  );
}
