import { redirect } from "next/navigation";
import { getCueCards, getSpeakingP1 } from "@/lib/content";
import { pickFresh } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SpeakingMock({ searchParams }: { searchParams: Promise<{ mock?: string }> }) {
  const { mock } = await searchParams;
  const p1 = await pickFresh(getSpeakingP1());
  const cc = await pickFresh(getCueCards());
  if (!p1 || !cc) redirect("/speaking");
  redirect(`/speaking/session?p1=${p1.id}&p2=${cc.id}&p3=${cc.id}${mock ? `&mock=${mock}` : ""}`);
}
