# Decisions

Choices made while building, so you can see (and change) them.

## Stack & structure
- **Next.js 16 (App Router) + React 19 + Tailwind 4 + TypeScript 5.** TypeScript 7 was the npm default but Next's type plugin targets 5.x, so it is pinned to 5.
- **SQLite via better-sqlite3 + Drizzle ORM.** Tables are created with `CREATE TABLE IF NOT EXISTS` on first use (`lib/db/schema.ts → DDL`) instead of drizzle-kit migrations: one file, no migration step, easy to back up (`data/ielts.db`). Set `IELTS_DB_PATH` to use another file (the screenshots/tests use `data/test.db`).
- **Content is plain JSON in `/content`, read from disk on each request**, so adding content needs no rebuild. Schemas are Zod (`lib/content-schemas.ts`); `npm run validate-content` also writes JSON Schema files to `content/schemas/`.
- **Rubrics live once**, in `skills/ielts-daily/references/rubrics/*.md`. The app's marking prompts load the same files, so the app and the claude.ai skill mark against identical criteria.
- No login, no external services besides the optional Anthropic API.

## Marking
- **Model**: default `claude-opus-5-5` (switchable to `claude-sonnet-5-5` in Settings, or `IELTS_MODEL` in `.env.local`). Adaptive thinking, effort `high` for marking, `medium` for handwriting transcription. Structured output via `messages.parse` + Zod (`lib/marking-schemas.ts`), so marks are always machine-readable.
- **No server-side refusal fallback** is configured: marking essays is low-risk, and `stop_reason: "refusal"` is surfaced as an error that tells you to use the copy-prompt fallback.
- **No API key → copy-prompt flow.** Every marking screen has *Copy marking prompt*. The prompt asks claude.ai to end with a JSON block in the same shape the API returns; *Paste Claude's reply* parses that block and stores the marks exactly as if the API had marked it (criteria, errors → mistake log, vocab upgrades → deck).
- **Handwriting**: photos are downscaled in the browser to ≤2000 px JPEG before upload (phone photos are often 5–10 MB), saved under `data/uploads/<attempt>/`, transcribed by the API (errors kept, `[?word?]` for illegible words), then shown for you to correct *misreadings only* before marking.
- **Writing bands**: criteria are whole bands; task band = mean of the 4 (unrounded); Writing band = round-to-0.5 of (T1 + 2×T2)/3. A single-task attempt shows its task band rounded to 0.5, labelled "estimate · single task".
- Re-marking an attempt replaces the marks but does not add the errors/vocab a second time.

## Scoring
- Raw→band uses the official table in the brief for 11–40. **Below 11 the brief gives no values; I extrapolated** (8–10 → 3.5, 6–7 → 3, 4–5 → 2.5, 1–3 → 2, 0 → 0). These only matter for very poor partial results.
- Partial drills: `% correct` plus band from `raw/total × 40`, always labelled "approx." and "Drill — not score-predictive".
- Overall rounding implemented as: fraction < .25 → down; .25 ≤ fraction < .75 → .5; ≥ .75 → up (covers the brief's examples 6.25→6.5, 6.75→7, 6.125→6, 3.875→4).
- **Latest band per section** on the dashboard: Listening/Reading use only official or mock attempts (score-predictive); Writing/Speaking use the latest estimate.
- **Target tracker**: overall ≥ T needs a mean ≥ T − 0.25, so the needed band for missing sections is the smallest half band reaching 4 × (T − 0.25).
- Answer matching: case-insensitive, trims punctuation, accepts `a / b` alternatives and `(optional) words` in keys, T/F/NG abbreviations, `1,500`=`1500`, `9.30`=`9:30`. Spelling must be exact (as in the real test).

## Schedule
- Phases are computed **relative to the exam date** (diagnostic ≥ 22 days before, build 11–21, mock week 3–10, taper 1–2), so moving the exam date in Settings shifts the whole plan.
- "Day" session = before 17:00 Nepal time, "night" after. Time zone is fixed to Asia/Kathmandu.
- Adaptive: question types with ≥ 4 answered questions and < 70 % accuracy get an extra 15-min drill (up to 2 per day). In mock week, Wednesday evening is the "free evening" extra mock.
- "Sessions this week" counts distinct (date, day/night) slots with logged activity, Sunday–Saturday.

## UI
- Bottom tab bar on phones, top nav on desktop. Clipboard copy falls back to `execCommand` because the Clipboard API is blocked on plain-http LAN addresses (phone use).
- Charts are hand-written SVG (no chart library) so Task 1 visuals render identically everywhere and the bundle stays small.
