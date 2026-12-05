import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import { getSettings } from "@/lib/settings";
import { todayKTM, daysBetween, fmtDate } from "@/lib/time";

export const metadata: Metadata = { title: "IELTS Coach", description: "Personal IELTS Academic practice" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4f46e5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const s = getSettings();
  return (
    <html lang="en-GB">
      <body className="min-h-screen antialiased">
        <div className="md:flex">
          <Nav daysLeft={daysBetween(todayKTM(), s.examDate)} examLabel={fmtDate(s.examDate)} />
          <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
