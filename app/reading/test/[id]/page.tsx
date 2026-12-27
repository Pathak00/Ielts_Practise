import { notFound } from "next/navigation";
import { fullReadingTest, sanitizePassage } from "@/lib/reading";
import { ERROR_REASONS } from "@/lib/official";
import { getSettings } from "@/lib/settings";
import ReadingTest from "../../[id]/ReadingTest";

export const dynamic = "force-dynamic";

export default async function FullReadingTestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mock?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ft = fullReadingTest(id);
  if (!ft) notFound();
  return (
    <ReadingTest
      passages={ft.passages.map((p) => sanitizePassage(p))}
      minutes={60}
      reasons={[...ERROR_REASONS]}
      mockId={sp.mock ? Number(sp.mock) : undefined}
      test={{ id: ft.test.id, title: ft.test.title }}
      computer={(await getSettings()).testFormat !== "paper"}
    />
  );
}
