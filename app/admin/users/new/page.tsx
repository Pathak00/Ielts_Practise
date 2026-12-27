import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { PageHeader } from "@/components/page";
import AdminCreateStudent from "@/components/AdminCreateStudent";

export const dynamic = "force-dynamic";

export default async function AdminNewStudentPage() {
  await requireAdmin();
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/admin" className="text-sm text-indigo-700">← All students</Link>
      <PageHeader title="Add a student" subtitle="Create an account for a student. Works even when public sign-ups are closed." />
      <AdminCreateStudent />
    </div>
  );
}
