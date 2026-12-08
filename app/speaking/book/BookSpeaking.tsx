"use client";
import { useState } from "react";
import { BookPicker, useSaved } from "@/components/book-picker";
import { camId, camLabel } from "@/lib/cambridge-plan";
import { parseBookSpeaking } from "@/lib/book-speaking";
import SpeakingSession from "../session/SpeakingSession";

interface Q { p1: string; p2: string; p3: string }

export default function BookSpeaking({ initialBook, initialTest }: { initialBook: number; initialTest: number }) {
  const [book, setBook] = useState(initialBook);
  const [test, setTest] = useState(initialTest);
  const [q, setQ] = useSaved<Q>(`book:speaking:${book}:${test}`, () => ({ p1: "", p2: "", p3: "" }));
  const [started, setStarted] = useState(false);
  const label = camLabel(book, test);
  const parts = parseBookSpeaking(q, camId(book, test, "speaking"));

  if (started) return <SpeakingSession parts={parts} title={`${label}: Speaking`} />;

  return (
    <div className="space-y-4">
      <section className="card space-y-3">
        <BookPicker book={book} test={test} onChange={(b, t) => { setBook(b); setTest(t); }} />
        <p className="text-sm text-slate-600">
          Open <b>{label}</b> at the Speaking section and copy the questions below, one per line. They are saved on this device. Leave a part empty to skip it.
        </p>
      </section>

      <section className="card space-y-2">
        <h2 className="h2">Part 1 questions</h2>
        <p className="text-xs text-slate-500">Topic names (lines without a question mark) are fine; only the questions are asked.</p>
        <textarea className="input h-40 text-sm" placeholder={"Work or studies\nDo you work or are you a student?\nWhat do you like about your job?\n\nParks\nHow often do you go to a park?"} value={q.p1} onChange={(e) => setQ({ ...q, p1: e.target.value })} />
      </section>
      <section className="card space-y-2">
        <h2 className="h2">Part 2 topic card</h2>
        <textarea
          className="input h-32 text-sm"
          placeholder={"Describe a time when you helped a friend.\nYou should say:\nwho the friend was\nwhat the problem was\nhow you helped\nand explain how you felt about helping your friend."}
          value={q.p2}
          onChange={(e) => setQ({ ...q, p2: e.target.value })}
        />
      </section>
      <section className="card space-y-2">
        <h2 className="h2">Part 3 questions</h2>
        <textarea className="input h-32 text-sm" placeholder={"Why do some people find it hard to ask for help?\nDo you think people help each other less than in the past?"} value={q.p3} onChange={(e) => setQ({ ...q, p3: e.target.value })} />
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn-primary btn-lg" disabled={!parts.length} onClick={() => setStarted(true)}>
          ▶ Start the test{parts.length ? ` (Part ${parts.map((p) => p.part).join(", ")})` : ""}
        </button>
        {!parts.length && <span className="muted">Type at least one part first.</span>}
      </div>
    </div>
  );
}
