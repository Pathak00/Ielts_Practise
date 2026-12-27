import Link from "next/link";
import { notFound } from "next/navigation";
import { getStudent, requireAdmin } from "@/lib/admin";
import { PageHeader } from "@/components/page";
import AdminStudentCard from "@/components/AdminStudentCard";
import { fmtDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminStudentPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const u = await getStudent(Number((await params).id));
  if (!u) notFound();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link href="/admin" className="text-sm text-indigo-700">← All students</Link>
      <PageHeader title={u.email} subtitle={`Joined ${fmtDate(u.joined)} · exam ${u.examDate ? fmtDate(u.examDate) : "not booked"} · ${u.tests} tests · last studied ${u.lastActive ? fmtDate(u.lastActive) : "never"}`} />
      <AdminStudentCard u={u} />
    </div>
  );
}
