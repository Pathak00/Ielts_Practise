import { notFound } from "next/navigation";
import { getCueCards, getSpeakingP1 } from "@/lib/content";
import SpeakingSession, { type SessionPart } from "./SpeakingSession";

export const dynamic = "force-dynamic";

export default async function SessionPage({ searchParams }: { searchParams: Promise<{ p1?: string; p2?: string; p3?: string; mock?: string }> }) {
  const sp = await searchParams;
  const parts: SessionPart[] = [];
  const p1 = sp.p1 ? getSpeakingP1().find((x) => x.id === sp.p1) : undefined;
  const cards = getCueCards();
  const c2 = sp.p2 ? cards.find((x) => x.id === sp.p2) : undefined;
  const c3 = sp.p3 ? cards.find((x) => x.id === sp.p3) : undefined;
  if (p1) parts.push({ part: 1, title: p1.topic, questions: p1.questions, contentId: p1.id });
  if (c2) parts.push({ part: 2, title: c2.title.replace(/^Describe /, "").replace(/\.$/, ""), questions: [c2.title], cue: { title: c2.title, bullets: c2.bullets, closing: c2.closing }, contentId: c2.id });
  if (c3) parts.push({ part: 3, title: `Discussion: ${c3.topic}`, questions: c3.part3, contentId: c3.id + "-P3" });
  if (!parts.length) notFound();
  const title = parts.length === 3 ? "Speaking mock (Parts 1–3)" : `Speaking Part ${parts.map((p) => p.part).join(" + ")}`;
  return <SpeakingSession parts={parts} title={title} mockId={sp.mock ? Number(sp.mock) : undefined} />;
}
