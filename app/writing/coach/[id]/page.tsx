import { notFound } from "next/navigation";
import { findTask, getSession, habitsFromMistakes, visualText } from "@/lib/coach/store";
import { resolveEngine } from "@/lib/marker";
import ThinkMode from "./ThinkMode";

export const dynamic = "force-dynamic";

export default async function CoachSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const s = getSession(Number((await params).id));
  const task = s && findTask(s.contentId);
  if (!s || !task) notFound();
  const e = await resolveEngine();
  return <ThinkMode id={s.id} task={task} initial={s.state} attemptId={s.attemptId} habits={habitsFromMistakes()} visual={visualText(s.contentId)} engine={{ kind: e.kind, label: e.label }} />;
}
