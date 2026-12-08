import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { PageHeader } from "@/components/page";
import BookTest from "./BookTest";
import { CAM_NEWEST } from "@/lib/cambridge-plan";

const num = (v: string | undefined, lo: number, hi: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : undefined;
};

export const dynamic = "force-dynamic";

export default async function BookPage({ searchParams }: { searchParams: Promise<{ section?: string; book?: string; test?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Test from your Cambridge book"
        back={{ href: sp.section === "reading" ? "/reading" : "/listening", label: sp.section === "reading" ? "Reading" : "Listening" }}
        subtitle="Questions from your book, audio from the book's links, answers and marking here."
      />
      <BookTest
        initialSection={sp.section === "reading" ? "reading" : "listening"}
        initialBook={num(sp.book, 1, CAM_NEWEST)}
        initialTest={num(sp.test, 1, 4)}
        readingLabels={READING_TYPE_LABELS}
      />
    </div>
  );
}
