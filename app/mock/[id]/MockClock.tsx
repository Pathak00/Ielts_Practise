"use client";
import { useEffect, useState } from "react";
import { fmtClock } from "@/components/ui";

/** Continuous mock clock: time since the mock started vs. the planned total. */
export default function MockClock({ startedAt, plannedMin, running }: { startedAt: string; plannedMin: number; running: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [running]);
  const sec = Math.max(0, (now - new Date(startedAt).getTime()) / 1000);
  const over = sec > plannedMin * 60;
  return (
    <div className={`rounded-lg px-3 py-1.5 font-mono text-lg ${over ? "bg-red-50 text-red-700" : "bg-slate-100"}`} title="Time since the mock started">
      ⏱ {fmtClock(sec)} <span className="text-xs text-slate-500">/ {plannedMin} min planned</span>
    </div>
  );
}
