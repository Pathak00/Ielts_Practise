import { PageHeader } from "@/components/page";
import { CAM_NEWEST } from "@/lib/cambridge-plan";
import { defaultWritingMode } from "@/lib/settings";
import BookWriting from "./BookWriting";

export const dynamic = "force-dynamic";

const num = (v: string | undefined, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : d;
};

/** Writing Tasks 1 and 2 from a Cambridge book: the user types the questions in, writes, and gets marked as usual. */
export default async function BookWritingPage({ searchParams }: { searchParams: Promise<{ book?: string; test?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Writing test from your Cambridge book"
        back={{ href: "/writing", label: "Writing" }}
        subtitle="Type the two questions from your book. Then write under exam timing and get marked like any other essay."
      />
      <BookWriting initialBook={num(sp.book, 1, CAM_NEWEST, CAM_NEWEST)} initialTest={num(sp.test, 1, 4, 1)} initialMode={await defaultWritingMode()} />
    </div>
  );
}
