import { PageHeader } from "@/components/page";
import { CAM_NEWEST } from "@/lib/cambridge-plan";
import BookSpeaking from "./BookSpeaking";

export const dynamic = "force-dynamic";

const num = (v: string | undefined, lo: number, hi: number, d: number) => {
  const n = Number(v);
  return Number.isInteger(n) && n >= lo && n <= hi ? n : d;
};

/** Speaking test from a Cambridge book: the user types the questions in; the app reads them out, records and marks. */
export default async function BookSpeakingPage({ searchParams }: { searchParams: Promise<{ book?: string; test?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="space-y-4">
      <PageHeader
        title="Speaking test from your Cambridge book"
        back={{ href: "/speaking", label: "Speaking" }}
        subtitle="Type the questions from your book once. The app then plays the examiner: it reads them out, records you and marks your answers."
      />
      <BookSpeaking initialBook={num(sp.book, 1, CAM_NEWEST, CAM_NEWEST)} initialTest={num(sp.test, 1, 4, 1)} />
    </div>
  );
}
