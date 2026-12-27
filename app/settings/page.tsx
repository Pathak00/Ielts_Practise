import { getSettings } from "@/lib/settings";
import { currentUser } from "@/lib/auth";
import { signOut } from "@/app/login/actions";
import SettingsForm from "./SettingsForm";
import ResetProgress from "@/components/ResetProgress";
import { PageHeader } from "@/components/page";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings(); // admins are sent to /admin here
  const user = await currentUser();
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Settings" subtitle="Your exam date, goal and study times, plus your account and data." />
      <SettingsForm initial={settings} />
      <section className="card space-y-3 text-sm">
        <h2 className="h2">Account</h2>
        <p>
          Signed in as <b>{user?.email}</b>. Your scores, essays and recordings are private to this account.
        </p>
        <form action={signOut}>
          <button className="btn-secondary" type="submit">Sign out</button>
        </form>
      </section>
      <section className="card space-y-2 text-sm">
        <h2 className="h2">My data</h2>
        <p className="muted">Download everything you have done here, or open your results in a spreadsheet.</p>
        <p className="flex flex-wrap gap-2">
          <a className="btn-secondary" href="/api/backup">⬇️ Download my data</a>
          <a className="btn-secondary" href="/api/export?format=csv">Scores (CSV)</a>
          <a className="btn-secondary" href="/api/export?format=csv&table=mistakes">Mistakes (CSV)</a>
        </p>
      </section>
      <section className="card space-y-2 text-sm">
        <h2 className="h2">Start again</h2>
        <p className="muted">Delete your scores for one skill or for everything and work again from zero. You will be asked to confirm.</p>
        <ResetProgress />
      </section>
    </div>
  );
}
