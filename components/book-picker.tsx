"use client";
// Book + test picker for the Cambridge book pages, and text kept on this device per book test.
import { useEffect, useRef, useState } from "react";
import { CAM_NEWEST } from "@/lib/cambridge-plan";

const BOOKS = Array.from({ length: CAM_NEWEST }, (_, i) => CAM_NEWEST - i);

export function BookPicker({ book, test, onChange }: { book: number; test: number; onChange: (book: number, test: number) => void }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className="label">Book</label>
        <select className="input" value={book} onChange={(e) => onChange(Number(e.target.value), test)}>
          {BOOKS.map((b) => <option key={b} value={b}>Cambridge IELTS {b}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Test</label>
        <select className="input" value={test} onChange={(e) => onChange(book, Number(e.target.value))}>
          {[1, 2, 3, 4].map((t) => <option key={t} value={t}>Test {t}</option>)}
        </select>
      </div>
    </div>
  );
}

/** State saved in localStorage under `key`; reloads when the key changes (another book or test). */
export function useSaved<T>(key: string, init: () => T): [T, (v: T) => void, boolean] {
  const [v, setV] = useState<T>(init);
  const [ready, setReady] = useState(false);
  const loaded = useRef<string | null>(null);
  useEffect(() => {
    try {
      const s = localStorage.getItem(key);
      setV(s ? { ...init(), ...(JSON.parse(s) as T) } : init());
    } catch {
      setV(init());
    }
    loaded.current = key;
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return [v, (nv: T) => { setV(nv); if (loaded.current === key) localStorage.setItem(key, JSON.stringify(nv)); }, ready];
}
