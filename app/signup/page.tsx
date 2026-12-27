import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import Link from "next/link";
import AuthForm from "../login/AuthForm";
import { getAiSettings } from "@/lib/settings";
import { signUp } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  if (await currentUser()) redirect("/");
  if (!(await getAiSettings()).signupsOpen)
    return (
      <div className="mx-auto mt-10 max-w-sm space-y-4 text-center">
        <h1 className="h1">Sign-ups are closed</h1>
        <p className="muted">New accounts can&apos;t be created right now. Ask the admin to open sign-ups or to make an account for you.</p>
        <Link href="/login" className="btn-secondary">Back to sign in</Link>
      </div>
    );
  return (
    <div className="mx-auto mt-10 max-w-sm space-y-6">
      <header className="space-y-1 text-center">
        <h1 className="h1">Create your account</h1>
        <p className="muted">Your scores, essays and recordings are private to you.</p>
      </header>
      <AuthForm mode="signup" action={signUp} />
    </div>
  );
}
