import { notFound } from "next/navigation";
import { getTask1, getTask2 } from "@/lib/content";
import { defaultWritingMode } from "@/lib/settings";
import WritingExam from "./WritingExam";

export const dynamic = "force-dynamic";

export default async function ExamPage({ searchParams }: { searchParams: Promise<{ t1?: string; t2?: string; mode?: string; mock?: string }> }) {
  const sp = await searchParams;
  const t1 = sp.t1 ? getTask1().find((t) => t.id === sp.t1) : undefined;
  const t2 = sp.t2 ? getTask2().find((t) => t.id === sp.t2) : undefined;
  if (!t1 && !t2) notFound();
  return <WritingExam t1={t1} t2={t2} mode={sp.mode === "typed" || sp.mode === "hand" ? sp.mode : await defaultWritingMode()} mockId={sp.mock ? Number(sp.mock) : undefined} />;
}
