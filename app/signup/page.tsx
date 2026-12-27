import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AuthForm from "../login/AuthForm";
import { signUp } from "../login/actions";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  if (await currentUser()) redirect("/");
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
