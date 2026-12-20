"use client";
import { useEffect, useRef, useState } from "react";

export function CopyButton({ text, label = "Copy marking prompt", className = "btn-secondary" }: { text: string | (() => string); label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const t = typeof text === "function" ? text() : text;
        try {
          await navigator.clipboard.writeText(t);
        } catch {
          // clipboard API needs https or localhost; fall back for phones on LAN
          const ta = document.createElement("textarea");
          ta.value = t;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      }}
    >
      📋 {done ? "Copied!" : label}
    </button>
  );
}

export function fmtClock(sec: number) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** Countdown timer. Calls onEnd once. `running` controls it. Reports elapsed via onTick. */
export function useCountdown(totalSec: number, running: boolean, onEnd?: () => void) {
  const [left, setLeft] = useState(totalSec);
  const ended = useRef(false);
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  useEffect(() => {
    setLeft(totalSec);
    ended.current = false;
  }, [totalSec]);
  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const startLeft = left;
    const id = setInterval(() => {
      const l = startLeft - (Date.now() - started) / 1000;
      setLeft(l);
      if (l <= 0 && !ended.current) {
        ended.current = true;
        endRef.current?.();
      }
    }, 250);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running]);
  return { left, elapsed: totalSec - left, reset: () => setLeft(totalSec) };
}

export function TimerDisplay({ left, total }: { left: number; total: number }) {
  const warn = left < 300;
  const over = left <= 0;
  return (
    <div
      className={`rounded-lg px-3 py-1.5 font-mono text-lg font-semibold tabular-nums ${over ? "bg-red-600 text-white" : warn ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-800"}`}
      title={`of ${fmtClock(total)}`}
    >
      {over ? `+${fmtClock(-left)}` : fmtClock(left)}
    </div>
  );
}

export function Band({ value, size = "md" }: { value: number | null | undefined; size?: "sm" | "md" | "lg" }) {
  const v = value ?? null;
  const color = v === null ? "bg-slate-100 text-slate-400" : v >= 7.5 ? "bg-emerald-600 text-white" : v >= 6.5 ? "bg-indigo-600 text-white" : v >= 5.5 ? "bg-amber-500 text-white" : "bg-red-500 text-white";
  const sz = size === "lg" ? "h-16 w-16 text-2xl" : size === "sm" ? "h-8 w-8 text-sm" : "h-11 w-11 text-lg";
  return <div className={`flex shrink-0 items-center justify-center rounded-full font-bold ${color} ${sz}`}>{v === null ? "–" : Number.isInteger(v * 2) ? v.toFixed(1) : v.toFixed(2)}</div>;
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>;
}

export async function postJson<T = unknown>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

/** Remove a saved Listening/Reading result (two clicks), then refresh the page's lists. */
export function DeleteAttemptButton({ id, label = "Delete" }: { id: number; label?: string }) {
  const [arm, setArm] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={`rounded px-1.5 py-0.5 text-xs ${arm ? "bg-red-600 text-white" : "text-slate-400 hover:bg-red-50 hover:text-red-700"}`}
      disabled={busy}
      title="Remove this saved result (its mistakes and question stats are removed too)"
      onBlur={() => setArm(false)}
      onClick={async () => {
        if (!arm) return setArm(true);
        setBusy(true);
        const res = await fetch(`/api/attempts/${id}`, { method: "DELETE" });
        if (!res.ok) {
          const r = await res.json().catch(() => ({}));
          window.console.error(r.error);
          setBusy(false);
          setArm(false);
          return;
        }
        window.location.reload();
      }}
    >
      {busy ? "…" : arm ? "Sure? Delete" : label}
    </button>
  );
}
