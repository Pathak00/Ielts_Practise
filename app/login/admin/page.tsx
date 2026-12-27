import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AuthForm from "../AuthForm";
import { signInAdmin } from "../actions";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const u = await currentUser();
  if (u) redirect(u.role === "admin" ? "/admin" : "/");
  return (
    <div className="mx-auto mt-10 max-w-sm space-y-6">
      <header className="space-y-1 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 text-xl">🛡️</div>
        <h1 className="h1">Admin sign-in</h1>
        <p className="muted">For managing student accounts and app settings.</p>
      </header>
      <AuthForm mode="admin" action={signInAdmin} />
    </div>
  );
}
