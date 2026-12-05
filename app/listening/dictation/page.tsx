import { getDictation } from "@/lib/content";
import { DICTATION_CATEGORIES } from "@/lib/content-schemas";
import Dictation from "./Dictation";

export const dynamic = "force-dynamic";

export default function DictationPage() {
  return <Dictation items={getDictation()} categories={[...DICTATION_CATEGORIES]} />;
}
