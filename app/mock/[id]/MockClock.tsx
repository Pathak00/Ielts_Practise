"use client";
import { useEffect, useState } from "react";
import { fmtClock } from "@/components/ui";

type Saved = { acc: number; since: number | null };

/**
 * Mock stopwatch the student controls: starts at 0:00 when the mock is first opened, can be paused, resumed and reset.
 * Kept in this browser per mock, so it carries on while they move between the mock's sections.
 */
export default function MockClock({ mockId, plannedMin }: { mockId: number; plannedMin: number }) {
  const key = `ielts-mock-clock-${mockId}`;
  const [clock, setClock] = useState<Saved | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [confirmReset, setConfirmReset] = useState(false);

  const save = (c: Saved) => {
    setClock(c);
    try {
      localStorage.setItem(key, JSON.stringify(c));
    } catch {
      /* private mode: the clock still works for this visit */
    }
  };

  useEffect(() => {
    let c: Saved | null = null;
    try {
      const raw = localStorage.getItem(key);
      if (raw) c = JSON.parse(raw) as Saved;
    } catch {
      /* ignore */
    }
    if (!c || typeof c.acc !== "number") c = { acc: 0, since: Date.now() }; // first open: start from zero
    save(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const running = clock?.since != null;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);

  if (!clock) return <div className="h-10 w-48 rounded-lg bg-slate-100" aria-hidden />;
  const sec = Math.max(0, clock.acc + (clock.since != null ? (now - clock.since) / 1000 : 0));
  const over = sec > plannedMin * 60;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className={`rounded-lg px-3 py-1.5 font-mono text-lg ${over ? "bg-red-50 text-red-700" : running ? "bg-slate-100" : "bg-amber-50 text-amber-800"}`} title="Your time on this mock">
        ⏱ {fmtClock(sec)} <span className="text-xs text-slate-500">/ {plannedMin} min{running ? "" : " · paused"}</span>
      </div>
      {running ? (
        <button type="button" className="btn-secondary py-1.5" onClick={() => save({ acc: sec, since: null })}>⏸ Pause</button>
      ) : (
        <button type="button" className="btn-primary py-1.5" onClick={() => { setNow(Date.now()); save({ acc: clock.acc, since: Date.now() }); }}>▶ Resume</button>
      )}
      {confirmReset ? (
        <span className="flex items-center gap-1 text-sm">
          Reset to 0:00?
          <button type="button" className="btn-ghost py-1 text-rose-700" onClick={() => { setNow(Date.now()); save({ acc: 0, since: running ? Date.now() : null }); setConfirmReset(false); }}>Yes</button>
          <button type="button" className="btn-ghost py-1" onClick={() => setConfirmReset(false)}>No</button>
        </span>
      ) : (
        <button type="button" className="btn-ghost py-1.5" onClick={() => setConfirmReset(true)}>↺ Reset</button>
      )}
    </div>
  );
}
