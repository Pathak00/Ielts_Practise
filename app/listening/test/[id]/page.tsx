import { notFound } from "next/navigation";
import { clientListening } from "@/lib/listening";
import { ERROR_REASONS } from "@/lib/official";
import { getSettings } from "@/lib/settings";
import ListeningTest from "./ListeningTest";

export const dynamic = "force-dynamic";

export default async function ListeningTestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ part?: string; mode?: string; mock?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const parts = sp.part ? sp.part.split(",").map(Number).filter(Boolean) : undefined;
  const t = clientListening(id, parts);
  if (!t) notFound();
  const mode = sp.mock || (!parts && sp.mode !== "practice") ? "exam" : sp.mode === "exam" ? "exam" : "practice";
  return <ListeningTest key={`${id}-${sp.part ?? "all"}-${mode}`} test={t} mode={mode} reasons={[...ERROR_REASONS]} mockId={sp.mock ? Number(sp.mock) : undefined} format={(await getSettings()).testFormat ?? "computer"} />;
}
