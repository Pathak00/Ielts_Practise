import { notFound } from "next/navigation";
import { findPassage } from "@/lib/content";
import { sanitizePassage } from "@/lib/reading";
import { getSettings } from "@/lib/settings";
import { ERROR_REASONS } from "@/lib/official";
import ReadingTest from "./ReadingTest";

export const dynamic = "force-dynamic";

export default async function ReadingTestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ type?: string; mock?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const p = findPassage(id);
  if (!p) notFound();
  const client = sanitizePassage(p, sp.type ? [sp.type] : undefined);
  if (!client.questionSets.length) notFound();
  const settings = await getSettings();
  const perPassage = settings.readingMinutesPerPassage;
  const minutes = sp.type ? Math.max(8, Math.round((perPassage * client.questionSets[0].questions.length) / 13)) : perPassage;
  return <ReadingTest passages={[client]} minutes={minutes} reasons={[...ERROR_REASONS]} mockId={sp.mock ? Number(sp.mock) : undefined} computer={settings.testFormat !== "paper"} />;
}
