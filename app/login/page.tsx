import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import AuthForm from "./AuthForm";
import { signIn } from "./actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await currentUser()) redirect("/");
  const { next } = await searchParams;
  return (
    <div className="mx-auto mt-10 max-w-sm space-y-6">
      <header className="space-y-1 text-center">
        <h1 className="h1">IELTS Coach</h1>
        <p className="muted">Sign in to continue your practice.</p>
      </header>
      <AuthForm mode="login" action={signIn} next={next} />
    </div>
  );
}
