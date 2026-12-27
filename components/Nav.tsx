"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/login/actions";

type L = { href: string; label: string; icon: string; match?: string[] };

const PRACTICE_PATHS = ["/practice", "/writing", "/reading", "/listening", "/speaking", "/vocab", "/official"];

const GROUPS: { title?: string; links: L[] }[] = [
  { links: [{ href: "/", label: "Today", icon: "🏠" }] },
  {
    title: "Practise",
    links: [
      { href: "/writing", label: "Writing", icon: "✍️" },
      { href: "/reading", label: "Reading", icon: "📖", match: ["/reading", "/official"] },
      { href: "/listening", label: "Listening", icon: "🎧" },
      { href: "/speaking", label: "Speaking", icon: "🎤" },
      { href: "/vocab", label: "Vocabulary", icon: "🗂️" },
    ],
  },
  {
    title: "Test yourself",
    links: [
      { href: "/mock", label: "Mock tests", icon: "⏱️" },
      { href: "/tracker", label: "My progress", icon: "📈" },
    ],
  },
];

const MOBILE: L[] = [
  { href: "/", label: "Today", icon: "🏠" },
  { href: "/practice", label: "Practise", icon: "📚", match: PRACTICE_PATHS },
  { href: "/mock", label: "Mock", icon: "⏱️" },
  { href: "/tracker", label: "Progress", icon: "📈" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function Nav({ daysLeft, examLabel, email }: { daysLeft: number; examLabel: string; email: string }) {
  const path = usePathname();
  const active = (l: L) => {
    if (l.href === "/") return path === "/";
    return (l.match ?? [l.href]).some((m) => path === m || path.startsWith(m + "/") || path.startsWith(m + "?"));
  };
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-5 md:flex print:hidden">
        <Link href="/" className="mb-6 flex items-center gap-2 px-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white">7.5</span>
          <span className="leading-tight">
            <span className="block text-sm font-bold">IELTS Coach</span>
            <span className="block text-xs text-slate-500">Academic · target 7.5</span>
          </span>
        </Link>
        <nav className="flex-1 space-y-5 overflow-y-auto">
          {GROUPS.map((g, i) => (
            <div key={i}>
              {g.title && <div className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{g.title}</div>}
              <ul className="space-y-0.5">
                {g.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      className={`flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm ${active(l) ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-700 hover:bg-slate-100"}`}
                    >
                      <span className="w-5 text-center">{l.icon}</span>
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="rounded-xl bg-indigo-50 px-3 py-2">
            <div className="text-2xl font-bold text-indigo-700">{Math.max(0, daysLeft)} <span className="text-sm font-medium">days</span></div>
            <div className="text-xs text-indigo-900/70">{examLabel}</div>
            <div className="mt-1 truncate text-[11px] text-slate-500" title={email}>{email}</div>
          </div>
          <form action={signOut}>
            <button type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left text-sm text-slate-700 hover:bg-slate-100">
              <span className="w-5 text-center">🚪</span>Sign out
            </button>
          </form>
          <Link href="/settings" className={`flex items-center gap-2.5 rounded-lg px-2 py-2 text-sm ${path.startsWith("/settings") ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-700 hover:bg-slate-100"}`}>
            <span className="w-5 text-center">⚙️</span>Settings
          </Link>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-2.5 backdrop-blur md:hidden print:hidden">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-xs font-bold text-white">7.5</span>
          <span className="text-sm font-bold">IELTS Coach</span>
        </Link>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">{Math.max(0, daysLeft)} days to go</span>
      </header>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden print:hidden">
        {MOBILE.map((l) => (
          <Link key={l.href} href={l.href} className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active(l) ? "text-indigo-700" : "text-slate-500"}`}>
            <span className={`flex h-7 w-12 items-center justify-center rounded-full text-lg ${active(l) ? "bg-indigo-100" : ""}`}>{l.icon}</span>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
