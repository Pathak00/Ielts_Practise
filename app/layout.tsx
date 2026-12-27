import type { Metadata, Viewport } from "next";
import "./globals.css";
import Nav from "@/components/Nav";
import { getSettings, planTarget } from "@/lib/settings";
import { currentUser } from "@/lib/auth";
import AdminNav from "@/components/AdminNav";
import { todayKTM, daysBetween, fmtDate } from "@/lib/time";

export const metadata: Metadata = { title: "IELTS Coach", description: "Personal IELTS Academic practice" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#4f46e5" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Login and sign-up pages: no account yet, so no settings and no navigation.
  const user = await currentUser();
  const admin = user?.role === "admin";
  // admins have no study settings or plan
  const s = user && !admin ? await getSettings() : null;
  return (
    <html lang="en-GB">
      <body className="min-h-screen antialiased">
        <div className="md:flex">
          {admin && <AdminNav username={user!.email} />}
          {s && (
            <Nav
              daysLeft={daysBetween(todayKTM(), planTarget(s))}
              examLabel={s.examDate ? `until your exam · ${fmtDate(s.examDate)}` : `left in your ${30}-day plan · no exam booked`}
              email={user!.email}
            />
          )}
          <main className="mx-auto w-full max-w-5xl min-w-0 flex-1 px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-8">{children}</main>
        </div>
      </body>
    </html>
  );
}
