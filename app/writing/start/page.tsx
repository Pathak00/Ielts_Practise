import { redirect } from "next/navigation";
import { getTask1, getTask2 } from "@/lib/content";
import { pickFresh } from "@/lib/data";
import { defaultWritingMode } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** One-tap start: picks the least-recently-used prompt(s) and opens the timed exam screen. */
export default async function WritingStart({ searchParams }: { searchParams: Promise<{ task?: string; mode?: string }> }) {
  const sp = await searchParams;
  const mode = sp.mode === "typed" || sp.mode === "hand" ? sp.mode : await defaultWritingMode();
  const q = new URLSearchParams();
  if (sp.task === "1" || sp.task === "both") q.set("t1", (await pickFresh(getTask1()))!.id);
  if (sp.task !== "1") q.set("t2", (await pickFresh(getTask2()))!.id);
  q.set("mode", mode);
  redirect(`/writing/exam?${q}`);
}
