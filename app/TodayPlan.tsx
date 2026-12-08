"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { PlanItem } from "@/lib/schedule";

type Slot = "day" | "night";

/** Today's plan as a checklist. Ticks are kept on this device (localStorage, per date). */
export default function TodayPlan({
  date,
  slot,
  day,
  night,
  dayLabel,
  nightLabel,
}: {
  date: string;
  slot: Slot;
  day: PlanItem[];
  night: PlanItem[];
  dayLabel: string;
  nightLabel: string;
}) {
  const key = `ielts-plan-done:${date}`;
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch {}
    setReady(true);
  }, [key]);
  const toggle = (id: string) => {
    const next = done.includes(id) ? done.filter((d) => d !== id) : [...done, id];
    setDone(next);
    localStorage.setItem(key, JSON.stringify(next));
  };

  // The current session comes first, then the other one.
  const daySet = day.map((it, i) => ({ it, id: `day-${i}`, s: "day" as Slot }));
  const nightSet = night.map((it, i) => ({ it, id: `night-${i}`, s: "night" as Slot }));
  const all = slot === "day" ? [...daySet, ...nightSet] : [...nightSet, ...daySet];
  const next = all.find((x) => !done.includes(x.id));
  const total = day.length + night.length;
  const doneCount = [...day.map((_, i) => `day-${i}`), ...night.map((_, i) => `night-${i}`)].filter((id) => done.includes(id)).length;

  if (total === 0) return null;

  return (
    <div className="space-y-4">
      {ready && next ? (
        <section className="rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-600 to-violet-600 p-6 text-white shadow-xl shadow-indigo-200/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wider">Up next · {next.s === "day" ? dayLabel : nightLabel}</span>
            <span className="text-sm text-indigo-100">
              {doneCount} of {total} done today
            </span>
          </div>
          <h2 className="mt-4 text-2xl font-bold leading-snug md:text-3xl">{next.it.title}</h2>
          {next.it.note && <p className="mt-1 text-indigo-100">{next.it.note}</p>}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link href={next.it.href} className="btn btn-lg bg-white text-indigo-700 shadow-sm hover:bg-indigo-50">
              ▶ Start · {next.it.minutes} min
            </Link>
            <button onClick={() => toggle(next.id)} className="btn text-white/90 hover:bg-white/10">
              ✓ Mark as done
            </button>
          </div>
        </section>
      ) : ready ? (
        <section className="rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 p-6 text-white shadow-xl shadow-emerald-100">
          <div className="text-4xl">🎉</div>
          <h2 className="mt-2 text-2xl font-bold">All done for today!</h2>
          <p className="text-emerald-50">Great work. Rest, or review some vocabulary if you have spare time.</p>
        </section>
      ) : (
        <div className="h-44 animate-pulse rounded-3xl bg-indigo-100" />
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {(["day", "night"] as const).map((s) => {
          const items = s === "day" ? day : night;
          return (
            <section key={s} className={`card ${slot === s ? "ring-2 ring-indigo-500/40" : ""}`}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold">
                  {s === "day" ? "☀️" : "🌙"} {s === "day" ? dayLabel : nightLabel}
                </h3>
                {slot === s && <span className="tag bg-indigo-600 text-white">Now</span>}
              </div>
              {items.length === 0 ? (
                <p className="muted">Nothing planned. Enjoy the break.</p>
              ) : (
                <ul className="space-y-2">
                  {items.map((it, i) => {
                    const id = `${s}-${i}`;
                    const isDone = done.includes(id);
                    return (
                      <li key={id} className={`flex items-center gap-3 rounded-xl border p-3 ${it.adaptive ? "border-amber-200 bg-amber-50/60" : it.cambridge ? "border-sky-200 bg-sky-50/60" : "border-slate-200"}`}>
                        <button
                          onClick={() => toggle(id)}
                          aria-label={isDone ? "Mark as not done" : "Mark as done"}
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${isDone ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300 hover:border-indigo-500"}`}
                        >
                          {isDone ? "✓" : ""}
                        </button>
                        <Link href={it.href} className="min-w-0 flex-1">
                          <div className={`text-sm font-medium ${isDone ? "text-slate-400 line-through" : "hover:text-indigo-700"}`}>{it.title}</div>
                          {it.note && !isDone && <div className="text-xs text-slate-500">{it.note}</div>}
                        </Link>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">{it.minutes}′</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
