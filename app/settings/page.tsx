import { getSettings, hasApiKey } from "@/lib/settings";
import { DB_PATH } from "@/lib/db";
import SettingsForm from "./SettingsForm";
import { skillHistoryBlock } from "@/lib/skill-history";
import { resolveEngine } from "@/lib/marker";
import { listOllamaModels } from "@/lib/ollama";
import { CopyButton } from "@/components/ui";
import { PageHeader } from "@/components/page";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [engine, models] = await Promise.all([resolveEngine(), listOllamaModels()]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Settings" subtitle="Your exam date, goal and study times, plus backups and exports." />
      <SettingsForm initial={getSettings()} ollamaModels={models} />
      <section className="card space-y-2 text-sm">
        <h2 className="h2">Status</h2>
        <p>
          Marking right now: <b className={engine.kind === "copy" ? "text-amber-700" : "text-emerald-700"}>{engine.kind === "copy" ? "copy & paste into claude.ai" : engine.label} ✓</b>
          {engine.note && <span className="block text-xs text-amber-700">{engine.note}</span>}
        </p>
        <p>
          Ollama: {models ? <b className="text-emerald-700">running ({models.length} model{models.length === 1 ? "" : "s"})</b> : <b className="text-slate-500">not running</b>}
        </p>
        <p>
          Anthropic API key:{" "}
          {hasApiKey() ? <b className="text-emerald-700">configured ✓</b> : <b className="text-slate-500">not set (optional)</b>}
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
      <section className="card space-y-2 text-sm">
        <h2 className="h2">Claude skill (ielts-daily)</h2>
        <p>Upload <code>dist/ielts-daily.skill</code> to claude.ai (Settings → Capabilities → Skills). To keep the skill from repeating prompts you have already done here, copy this block into <code>ielts-history.md</code> and attach it in chat (or keep it in a Claude Project).</p>
        <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded bg-slate-50 p-2 text-xs">{skillHistoryBlock()}</pre>
        <CopyButton text={skillHistoryBlock()} label="Copy skill history" />
      </section>
    </div>
  );
}
