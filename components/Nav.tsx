"use client";
import Link from "next/link";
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
      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-slate-200 bg-white py-1 md:hidden print:hidden">
        {[LINKS[0], LINKS[1], LINKS[2], LINKS[3], LINKS[4], LINKS[7]].map((l) => (
          <Link key={l.href} href={l.href} className={`flex flex-col items-center px-2 text-[11px] ${active(l.href) ? "text-blue-700" : "text-slate-500"}`}>
            <span className="text-lg leading-tight">{l.icon}</span>
            {l.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
