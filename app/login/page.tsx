import { redirect } from "next/navigation";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import AuthForm from "./AuthForm";
import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const u = await currentUser();
  if (u) redirect(u.role === "admin" ? "/admin" : "/");
  const { next } = await searchParams;
  return (
    <div className="mx-auto mt-10 max-w-sm space-y-6">
      <header className="space-y-1 text-center">
        <h1 className="h1">IELTS Coach</h1>
        <p className="muted">Sign in to continue your practice.</p>
      </header>
      <AuthForm mode="login" action={signIn} next={next} />
      <div className="text-center">
        <Link href="/login/admin" className="btn-ghost text-sm text-slate-600">🛡️ Admin sign-in</Link>
      </div>
    </div>
  );
}
