"use client";
import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Today", icon: "🏠" },
  { href: "/writing", label: "Writing", icon: "✍️" },
  { href: "/reading", label: "Reading", icon: "📖" },
  { href: "/listening", label: "Listening", icon: "🎧" },
  { href: "/speaking", label: "Speaking", icon: "🎤" },
  { href: "/vocab", label: "Vocab", icon: "🗂️" },
  { href: "/mock", label: "Mock", icon: "⏱️" },
  { href: "/tracker", label: "Tracker", icon: "📈" },
  { href: "/settings", label: "Settings", icon: "⚙️" },
];

export default function Nav() {
  const path = usePathname();
  const [more, setMore] = useState(false);
  const MAIN = [LINKS[0], LINKS[1], LINKS[2], LINKS[3], LINKS[4]];
  const EXTRA = LINKS.slice(5);
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-2">
          <Link href="/" className="font-bold text-blue-700">IELTS 7.5</Link>
          <nav className="hidden gap-1 md:flex">
            {LINKS.slice(1).map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-md px-2.5 py-1.5 text-sm ${active(l.href) ? "bg-blue-50 font-semibold text-blue-700" : "text-slate-600 hover:bg-slate-100"}`}
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      {more && <div className="fixed inset-0 z-30 bg-black/20 md:hidden" onClick={() => setMore(false)} />}
      {more && (
        <div className="fixed inset-x-2 bottom-16 z-40 grid grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-lg md:hidden">
          {EXTRA.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMore(false)} className={`flex flex-col items-center rounded-lg py-2 text-xs ${active(l.href) ? "bg-blue-50 text-blue-700" : "text-slate-600"}`}>
              <span className="text-xl">{l.icon}</span>
              {l.label}
            </Link>
          ))}
        </div>
      )}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex justify-around border-t border-slate-200 bg-white py-1 md:hidden print:hidden">
        {MAIN.map((l) => (
          <Link key={l.href} href={l.href} onClick={() => setMore(false)} className={`flex flex-col items-center px-2 text-[11px] ${active(l.href) ? "text-blue-700" : "text-slate-500"}`}>
            <span className="text-lg leading-tight">{l.icon}</span>
            {l.label}
          </Link>
        ))}
        <button onClick={() => setMore(!more)} className={`flex flex-col items-center px-2 text-[11px] ${more || EXTRA.some((l) => active(l.href)) ? "text-blue-700" : "text-slate-500"}`}>
          <span className="text-lg leading-tight">☰</span>
          More
        </button>
      </nav>
    </>
  );
}
