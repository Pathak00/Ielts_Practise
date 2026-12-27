import Link from "next/link";

/** Consistent page title block: optional back link, eyebrow, title, one-line explanation, actions on the right. */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  back,
  actions,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  eyebrow?: string;
  back?: { href: string; label: string };
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 space-y-2">
      {back && (
        <Link href={back.href} className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-indigo-700">
          ← {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 space-y-1">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <h1 className="h1">{title}</h1>
          {subtitle && <p className="max-w-2xl text-[15px] leading-relaxed text-slate-600">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** Big tappable choice: icon, title, time, one-sentence description. The whole card is the link. */
export function ActionCard({
  href,
  icon,
  title,
  meta,
  children,
  cta = "Start",
  highlight,
  post,
}: {
  href: string;
  icon: string;
  title: string;
  meta?: string;
  children?: React.ReactNode;
  cta?: string;
  highlight?: boolean;
  /** Render as a POST form (for routes that create something). */
  post?: boolean;
}) {
  const body = (
    <>
      <div className="flex items-start gap-3">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl ${highlight ? "bg-white/15" : "bg-indigo-50"}`}>{icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <h3 className="text-base font-semibold">{title}</h3>
            {meta && <span className={`text-xs font-medium ${highlight ? "text-indigo-100" : "text-slate-500"}`}>{meta}</span>}
          </div>
          {children && <div className={`mt-1 text-sm leading-relaxed ${highlight ? "text-indigo-100" : "text-slate-600"}`}>{children}</div>}
        </div>
      </div>
      <div className={`mt-4 inline-flex items-center gap-1 text-sm font-semibold ${highlight ? "text-white" : "text-indigo-700"}`}>{cta} →</div>
    </>
  );
  const cls = highlight
    ? "block w-full rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 p-5 text-left text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:shadow-xl"
    : "card-link w-full text-left";
  if (post)
    return (
      <form method="post" action={href}>
        <button className={cls}>{body}</button>
      </form>
    );
  return (
    <Link href={href} className={cls}>
      {body}
    </Link>
  );
}

export function SectionTitle({ children, hint, action }: { children: React.ReactNode; hint?: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="h2">{children}</h2>
        {hint && <p className="muted">{hint}</p>}
      </div>
      {action}
    </div>
  );
}

/** A collapsible "choose a specific one" block, closed by default so pages stay short. */
export function More({ title, hint, children, open }: { title: string; hint?: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details className="card group" open={open}>
      <summary className="flex items-center justify-between gap-3">
        <div>
          <div className="font-semibold">{title}</div>
          {hint && <div className="muted">{hint}</div>}
        </div>
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition group-open:rotate-180">
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8l5 5 5-5" /></svg>
        </span>
      </summary>
      <div className="mt-4">{children}</div>
    </details>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warn"; children: React.ReactNode }) {
  return (
    <p className={`flex gap-2 rounded-xl px-3 py-2 text-sm ${tone === "warn" ? "bg-amber-50 text-amber-900" : "bg-slate-100 text-slate-700"}`}>
      <span>{tone === "warn" ? "⚠️" : "ℹ️"}</span>
      <span>{children}</span>
    </p>
  );
}

/** An estimated IELTS band, e.g. on a model answer. */
export function BandBadge({ band }: { band: number }) {
  return <span className="whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">Band {band}</span>;
}
