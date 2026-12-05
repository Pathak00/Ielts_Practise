import { getSettings, hasApiKey } from "@/lib/settings";
import { DB_PATH } from "@/lib/db";
import SettingsForm from "./SettingsForm";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="h1">Settings</h1>
      <SettingsForm initial={getSettings()} />
      <section className="card space-y-2 text-sm">
        <h2 className="h2">Status</h2>
        <p>
          Anthropic API key:{" "}
          {hasApiKey() ? <b className="text-emerald-700">configured ✓ (in-app marking on)</b> : <b className="text-amber-700">not set — copy-prompt fallback is used</b>}
        </p>
        <p className="muted">Set it in <code>.env.local</code> as <code>ANTHROPIC_API_KEY=…</code> and restart the server.</p>
        <p>
          Database: <code className="break-all">{DB_PATH}</code>
        </p>
        <p>
          <a className="btn-secondary" href="/api/backup">⬇️ Download DB backup</a>{" "}
          <a className="btn-secondary" href="/api/export?format=json">Export JSON</a>{" "}
          <a className="btn-secondary" href="/api/export?format=csv">Attempts CSV</a>{" "}
          <a className="btn-secondary" href="/api/export?format=csv&table=mistakes">Mistakes CSV</a>{" "}
          <a className="btn-secondary" href="/api/export?format=csv&table=question_results">Question results CSV</a>
        </p>
      </section>
    </div>
  );
}
