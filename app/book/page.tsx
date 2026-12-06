import { READING_TYPE_LABELS } from "@/lib/content-schemas";
import { PageHeader } from "@/components/page";
import BookTest from "./BookTest";

export const dynamic = "force-dynamic";

export default async function BookPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Test from your Cambridge book"
        back={{ href: sp.section === "reading" ? "/reading" : "/listening", label: sp.section === "reading" ? "Reading" : "Listening" }}
        subtitle="Questions from your book, audio from the book's links, answers and marking here."
      />
      <BookTest initialSection={sp.section === "reading" ? "reading" : "listening"} readingLabels={READING_TYPE_LABELS} />
    </div>
  );
}
