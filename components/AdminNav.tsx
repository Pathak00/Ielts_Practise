"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/login/actions";

const LINKS = [
  { href: "/admin", label: "Students", icon: "👥", match: (p: string) => p === "/admin" || p.startsWith("/admin/users") },
  { href: "/admin/signups", label: "Sign-ups", icon: "🆕", match: (p: string) => p.startsWith("/admin/signups") },
  { href: "/admin/settings", label: "Settings", icon: "⚙️", match: (p: string) => p.startsWith("/admin/settings") },
];

/** Admins only manage accounts: Students, Sign-ups, Settings, Sign out. */
export default function AdminNav({ username }: { username: string }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden md:h-screen md:w-60 md:shrink-0 md:border-b-0 md:border-r">
      <div className="flex flex-col gap-2 px-3 py-3 md:h-full md:py-5">
        <div className="flex items-center justify-between md:mb-4 md:block md:px-2">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-slate-700 to-slate-900 text-sm">🛡️</span>
            <span>
              <span className="block text-sm font-bold">IELTS Coach</span>
              <span className="block text-xs text-slate-500">Admin · {username}</span>
            </span>
          </Link>
          <form action={signOut} className="md:hidden">
            <button type="submit" className="rounded-lg px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-100">Sign out</button>
          </form>
        </div>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {LINKS.map((l) => {
            const on = l.match(path);
            return (
              <Link key={l.href} href={l.href} aria-current={on ? "page" : undefined} className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm ${on ? "bg-indigo-50 font-semibold text-indigo-700" : "text-slate-700 hover:bg-slate-100"}`}>
                <span className="w-5 text-center">{l.icon}</span>
                {l.label}
              </Link>
            );
          })}
        </nav>
        <form action={signOut} className="mt-auto hidden border-t border-slate-100 pt-3 md:block">
          <button type="submit" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100">
            <span className="w-5 text-center">🚪</span>Sign out
          </button>
        </form>
      </div>
    </header>
  );
}
