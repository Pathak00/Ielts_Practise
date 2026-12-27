import Link from "next/link";
import { listStudents, requireAdmin } from "@/lib/admin";
import { PageHeader } from "@/components/page";
import { fmtDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AdminStudentsPage() {
  await requireAdmin();
  const students = await listStudents();
  return (
    <div className="space-y-4">
      <PageHeader
        title="Students"
        subtitle={`${students.length} student account${students.length === 1 ? "" : "s"}. Open one to change its email, set a new password or reset its scores.`}
        actions={<Link href="/admin/users/new" className="btn-primary">+ Add student</Link>}
      />
      {students.length === 0 ? (
        <p className="card muted">No students yet. Add one here, or share the sign-up link from the Sign-ups page.</p>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="hidden px-4 py-3 md:table-cell">Exam</th>
                <th className="px-4 py-3 text-right">Tests</th>
                <th className="hidden px-4 py-3 md:table-cell">Last studied</th>
                <th className="hidden px-4 py-3 lg:table-cell">Joined</th>
                <th className="px-4 py-3"><span className="sr-only">Manage</span></th>
              </tr>
            </thead>
            <tbody>
              {students.map((u) => (
                <tr key={u.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                  <td className="max-w-[12rem] break-words px-4 py-3 font-medium sm:max-w-none">{u.email}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{u.examDate ? fmtDate(u.examDate) : <span className="text-slate-400">not booked</span>}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{u.tests}</td>
                  <td className="hidden px-4 py-3 md:table-cell">{u.lastActive ? fmtDate(u.lastActive) : <span className="text-slate-400">never</span>}</td>
                  <td className="hidden px-4 py-3 text-slate-500 lg:table-cell">{fmtDate(u.joined)}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/admin/users/${u.id}`} className="btn-secondary whitespace-nowrap py-1.5 text-xs">Manage →</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
