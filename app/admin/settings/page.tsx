import { requireAdmin } from "@/lib/admin";
import { getAiSettings, hasApiKey } from "@/lib/settings";
import { resolveEngine } from "@/lib/marker";
import { listOllamaModels } from "@/lib/ollama";
import { PageHeader } from "@/components/page";
import AdminAppSettings from "@/components/AdminAppSettings";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requireAdmin();
  const [ai, engine, models] = await Promise.all([getAiSettings(), resolveEngine(), listOllamaModels()]);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Settings" subtitle="App-wide options. They apply to every student." />
      <section className="card space-y-2 text-sm">
        <h2 className="h2">Marking status</h2>
        <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1">
          <dt className="text-slate-500">Marking now</dt>
          <dd>
            <b className={engine.kind === "copy" ? "text-amber-700" : "text-emerald-700"}>{engine.kind === "copy" ? "copy & paste into claude.ai" : engine.label}</b>
            {engine.note && <span className="block text-xs text-amber-700">{engine.note}</span>}
          </dd>
          <dt className="text-slate-500">Ollama</dt>
          <dd>{models ? <b className="text-emerald-700">running ({models.length} model{models.length === 1 ? "" : "s"})</b> : <b className="text-slate-500">not running</b>}</dd>
          <dt className="text-slate-500">Anthropic API key</dt>
          <dd>{hasApiKey() ? <b className="text-emerald-700">configured</b> : <b className="text-slate-500">not set</b>} <span className="text-xs text-slate-500">(ANTHROPIC_API_KEY in .env.local, then restart)</span></dd>
        </dl>
      </section>
      <section className="card space-y-3 text-sm">
        <h2 className="h2">Who marks Writing & Speaking</h2>
        <AdminAppSettings initial={ai} ollamaModels={models} />
      </section>
    </div>
  );
}
