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

## Speaking (M3)
- Recording uses **MediaRecorder** (audio kept in `data/uploads/<attempt>/`) and live transcription uses the browser's **Web Speech API** (`webkitSpeechRecognition`, en-GB, auto-restarted when it stops). No server-side speech-to-text, so no extra API cost; on browsers without it (Firefox, some iOS) audio still records and the transcript is typed afterwards.
- Microphones only work in a **secure context**: `localhost` on the PC, or `npm run dev:https` (self-signed certificate) on the phone over LAN. A banner explains this when the mic is unavailable.
- Part 1/3 record the whole part as one take; "Next question" marks a split point so the transcript is stored as `[Q1] … [Q2] …`. Part 2 = 1:00 prep with notes, then 2:00 talk that stops automatically.
- Examiner mode reads intros/questions with `speechSynthesis` (en-GB voice when available). The full mock uses the Part 2 cue card's own Part 3 questions.
- Stats (wpm, fillers, repeated words) are computed locally from the transcript; only the transcript is sent for marking. Pronunciation is always shown with "not reliably assessable from text".

## Vocab & dictation (M3)
- SM-2 with four buttons (Again 1 / Hard 3 / Good 4 / Easy 5); "Again" re-queues the card for the same session. Up to 15 new cards per day, 60 reviews max per session. The bank is (re)seeded into SQLite whenever the files under `content/vocab/` change, so adding words needs no migration.
- The dictation drill uses the browser voice and strict spelling. Results are saved as a Listening **drill** (never band-predictive); wrong items go to the mistake log with reason "spelling".

## Content bank (M3)
- All content is original. Reading passages are authored with `scripts/reading-build.py` from the sources in `scripts/reading-src/`; the script numbers questions and writes standard IELTS instructions. `npm run validate-content -- --strict` checks the totals (25 passages, ≥ 6 sets per official type, 30 T2, 21 T1, 30 P1, 40 cue cards, 200 dictation, 400 vocab) and that every evidence sentence occurs in its passage.
- Dictation items are generated deterministically by `scripts/gen-dictation.py` (names spelled letter by letter, UK-style phone numbers, prices, dates, times, postcodes, commonly misspelled words).
- Task 1 items include an overview and key features (used by the marking prompt and shown after marking) rather than a full model answer; Task 2 items include a plan and a ~280–300-word Band 8-style model.

## Mock mode (M4)
- **Full mock** = official Listening → official Reading (entered on the official-entry screen, so they are score-predictive) → handwritten Writing T1+T2. One clock runs from the start of the mock (shown on the mock page against the planned 152 min); each section keeps its own timer as well. Writing is marked at the end ("Mark now"). Speaking is not part of the full mock because a separate examiner-mode session is more realistic; the overall band uses your latest Speaking estimate and says so.
- **Mini mock** = 1 drill passage (20 min) + Task 2 (40 min) + Speaking Part 2. Its Reading attempt stays `kind = drill`, so it never feeds the predicted Reading band. No overall band is shown for mini mocks.
- Progress comes from the attempts linked by `mock_id`, so a mock can be left and resumed (there is a dashboard banner for an open mock). A mock becomes "done" once every section has a band. Results compare each section with the previous completed mock of the same type and summarise the mistakes and their reasons.

## Tracker, export, backup (M4)
- Tracker: bands over time (official vs drill vs estimate), accuracy per question type for Reading and Listening (horizontal bars), lines for the Writing T1/T2 and Speaking criteria, speaking rate, minutes per day for the last 14 days, a 7/30-day table per section, and a day-vs-night split.
- Export: `/api/export?format=json` dumps every table; `format=csv&table=attempts|mistakes|question_results|…` gives one CSV per table (with a UTF-8 BOM so Excel opens it correctly).
- Backup: `/api/backup` (Settings button) and `npm run backup` use SQLite's online backup API into `data/backups/` (safe while the app runs). The script keeps the 30 newest copies.
- Mobile navigation: five tabs plus a "More" sheet (Vocab, Mock, Tracker, Settings).

## Claude skill (M5)
- `skills/ielts-daily/SKILL.md` handles the commands "ielts day", "mark my essay", "speaking mock", "ielts drill <type>" and "ielts history". Rubrics, question-type guides, the examiner script and the coaching rules are written by hand in my own words.
- **Single source of truth:** `npm run package-skill` regenerates the content catalogues (T2/T1/cue cards/Part 1/vocab/reading index/official links), essay structures, the Task 1 language bank, the scoring table, the schedule and the JSON marking shapes from the app's own files, then zips the folder into `dist/ielts-daily.skill` with SKILL.md at the top level. The skill's output therefore pastes straight into the app.
- **History:** claude.ai chats can't keep files, so the skill reads an attached `ielts-history.md` and appends an updated `<!-- ielts-history -->` block to each reply. The app produces the same block (Settings → Copy skill history) from `content_usage`, the latest bands and the weak types, so neither side repeats prompts.
- The skill's Reading drills are newly generated passages, not the app's 25. The app's passages are listed only so the skill avoids reusing their topics.
- `dist/ielts-daily.skill` is committed (the rest of `dist/` is ignored), so the deliverable is in the repo.

## Phone use (M5)
- `npm run dev` and `npm start` bind to 0.0.0.0:3000. The microphone needs a secure context on the phone, so the README gives three options: a Chrome flag for the LAN origin, `npm run dev:https` (or mkcert with the LAN IP), or doing Speaking on the PC at localhost.

## UI redesign (after M5, at the user's request: "make a proper, user-friendly UI")
- **Fewer choices per screen.** Navigation is grouped (Today / Practise / Test yourself / Settings): a sidebar on desktop and 5 bottom tabs on mobile, with a new `/practice` hub. Each skill page leads with 2–3 large action cards that start immediately: `/writing/start`, `/reading?go=1`, `/speaking?part=1|2`. Full lists are folded into "Or choose a specific …" sections.
- **Today = one next action.** An "Up next" hero picks the first unticked item of the current session. Plan items carry plain-language titles and notes, and link straight into the activity. Ticks are stored in localStorage per date (no DB change): they are a personal checklist, while the tracker still uses real attempts.
- **Plain language.** Content IDs and internal jargon are hidden from list views ("Drill — not score-predictive" becomes a short explanatory note; the honest labels stay on result screens). The colour palette moved to indigo/violet, with larger touch targets (min 40–48 px) and shared `PageHeader` / `ActionCard` / `More` components (`components/page.tsx`).
- The API-key banner was removed from Today. Marking screens already offer the copy-prompt fallback, and Settings shows the key status.

## Local marking with Ollama (user request: keep marking working after the Claude subscription ends)
- `lib/marker.ts` chooses the engine per request: Settings `engine` = auto | claude | ollama | copy. Auto means Claude API with a key → Ollama if `/api/tags` answers and the chosen model is installed → copy-prompt. Routes call the dispatcher, and `markedBy` records `api`, `paste` or `ollama:<model>`; the UI labels local marks "rough estimate ±1 band".
- `lib/ollama.ts` uses the same prompts and rubrics as Claude. It requests structured output with Ollama's `format` set to the Zod schema's JSON Schema, at temperature 0.2 with num_ctx 8192 (16384 for photos). Small models need guard rails, so criterion bands are rounded to whole bands from 1 to 9, the word count is recomputed in code, and Task Achievement/Response is capped at 5 when the answer is under 80 % of the minimum length.
- Calibration (`npm run ollama-check`, 3 Task 2 essays of known level, GTX 1650):
  - gemma3:4b scored 6.75 / 6.0 / 3.5 against expected ≈8 / 6–6.5 / 4.5–5. The order is right but it scores about 0.5–1 band low.
  - qwen2.5:3b scored 6.75 / 6.75 / 4.5, so it can't separate strong from average and isn't recommended.
  - No fixed offset is applied: three essays are too few to calibrate on. Users are told to compare against Claude while they still have it.
- Handwriting transcription uses a vision-capable local model (gemma3:4b). This is untested on real handwriting, so the corrected-text step stays mandatory and typing the answer remains the fallback.

## Everything inside the app (Listening and Reading tests)

- The user could not practise Listening without going to other websites. The app now contains full tests.
- **Real recordings, legally.** Official IELTS audio (Cambridge, British Council, IDP) is copyrighted, and the copies on free sites are mostly pirated, so it is not copied. Instead, Listening tests use **VOA Learning English** programmes. VOA is a US government broadcaster, so its work is public domain: the audio and transcripts may be reused. The questions are original, in the official IELTS formats.
- **Limits, stated in the app.**
  - The voices are American and mostly one presenter per section, with real interview clips.
  - Learner programmes are read slowly, so the default speed is 1.15× (about IELTS pace).
  - There are no Part 1-style form-filling phone calls in VOA, so 3 extra script-based tests (browser voices) cover forms, maps and bookings. They are in a collapsed "extra" section, because the user asked for real voices.
- **Audio files are not in git.** `npm run fetch-audio` downloads them (about 2–3 MB each) into `public/listening-audio/` from the URLs stored in each test.
- **Your own books.** The official-test page can play local audio files (object URLs, nothing uploaded), so a Cambridge book the user owns can be done inside the app and marked with its key.
- **Full Reading tests in Cambridge format.** Each test is three existing passages (`content/reading-tests.json`), renumbered 1–40 on the server (`shiftSet`). Every test is exactly 13 + 13 + 14 = 40 marks, as in the Cambridge books. To get there, a few passages lost a question (a "choose TWO" pair, a heading or two, one matching item), and R11, R13 and R23 each gained one new question with evidence. Every passage is now 13 or 14 marks, and R04 is the spare, used only as a drill.
- **Cambridge wording is generated, not stored.** `lib/cambridge.ts` writes the group headings ("Questions 12 and 13"), the instructions ("In boxes 1–5 on your answer sheet, write TRUE if…"), the list titles ("List of Headings", "List of People") and the "You should spend about 20 minutes on Questions 14–26…" line from the set and its real numbers. Stored text no longer has question numbers in it, because those were wrong once a passage was renumbered inside a full test. After submitting, an answer key in the book's style lists 1–40 by passage, with "choose TWO" pairs on one line.
- **Kinds.** Full in-app tests are saved as kind `test`. They count towards "Where you stand", labelled "full practice test" and *approx.* Single sections and passages stay `drill`.

## Cambridge books the user owns (`/book`)

- The audio links printed in Cambridge books (QR codes such as `www.cambridge.org/ELT_IELTS17_t3_audio1`) are opened by the user's own browser in a small pop-up window. The app does not download or store Cambridge audio, and cambridge.org refuses automated requests anyway.
- The book's questions and answer key are copyrighted, so they are not copied into the app. The app provides the answer sheet (40 boxes by part/passage), a timer, marking against the key the user types from the book, error reasons and question types. These are saved as kind `official`, so they count towards "Where you stand" as the most reliable estimate.
- Answers and keys are kept in `localStorage` per book/test/section, so a test can be paused and the key is typed only once.
- The link pattern can be edited (`{book}`, `{test}`, `{part}`) in case a book uses a different format.
- **Cambridge books in the daily plan** (user request: "in daily practice also add the Cambridge practice of all types"). Settings → "Cambridge IELTS books you have" (default 21–15, newest first, because the newest books match the current exam best). Every weekday the plan includes one book test: Sun Writing · Mon Reading · Tue Listening · Wed Speaking · Thu Listening · Fri Reading. Saturday keeps the app's own full tests, so the in-app bank is still used. The diagnostic days use a whole Cambridge test (all four skills), as it gives the most reliable starting band. Each book test has an id (`CAM19-T2-L/R/W/S`). The plan picks the first test not done yet, and when all are done it repeats the oldest. Listening/Reading results saved from `/book` before ids existed are matched by their title.
- Writing (`/writing/book`) and Speaking (`/speaking/book`) from a book: the questions are copyrighted, so the user types them in (saved in `localStorage`, on their device only). They are stored with the attempt (`promptText`), so marking works without app content. For Task 1, the chart stays in the book. The user can type its key figures; without them, the marker is told not to penalise figures it can't check.

## Keeping content in line with the current exam (Dec 2026)

- **Computer only.** IELTS stopped offering the paper test from mid-2026 (ielts.org, "Updates to IELTS test delivery"). The app's Reading and Listening screens already follow the computer test: split screen, typed answers, highlighting, a navigator, and 2 minutes to check at the end of Listening.
- **Reading question mix.** In the newest Cambridge books (20 and 21), summary completion (often 11–17 questions per test), matching information, T/F/NG, Y/N/NG and multiple choice dominate. Matching headings and diagram labelling are now rare. The older bank over-represented headings, so the new passages (R26–R31, Tests 9–10) use no headings or diagrams. Instead they use summary and note completion, some with a word box ("using the list of words, A–I"), matching information and features, "choose TWO", T/F/NG and Y/N/NG, and multiple choice. RT09 Passage 3 is a book review, a format that appears in Cambridge 21. Sources: per-test type tables on english-allinone.com for Cambridge 20 Tests 1–2 and 21 Tests 1–2.
- **Listening mix.** Cambridge 21 Listening uses a lot of matching/classification and "choose TWO" in Parts 2–3, and form/note completion in Parts 1 and 4. RL09–RL10 follow this: Part 1 and Part 4 are 10 note gaps, Part 2 is multiple choice plus matching from a box, and Part 3 is "choose TWO" plus matching or multiple choice. They are built from unused VOA recordings already in `voa-cache.json`.
- **Writing and Speaking topics.** T2-61 to T2-76, T1-36 to T1-43, P1-31 to P1-53 and CC-41 to CC-78 come from topics that test takers reported for March–November 2026 (ieltswritingpractice.app; ieltsactualtests.com and ielts9.io for Speaking Sep–Dec 2026). The wording is ours, written in the standard IELTS forms. Task 1 topics and chart types follow the reports, but the exam's real figures are not published, so the numbers are illustrative.
- **Authoring sources** are in `scripts/reading-src/R26_R28.py`, `R29_R31.py`, `scripts/writing-src/t2_batch3.py`, `t1_batch2.py`, `scripts/speaking-src/sep_dec_2026.py` and `scripts/listening-src/RL09.src.json`, `RL10.src.json`.


## Computer-delivered IELTS (at the user's request: "I will take the whole exam on a computer")
- **One setting, `testFormat`** (`computer` default, or `paper`), stored as a new key in the existing `settings` table. No table changes and no migration, so all past attempts, scores, mistakes, vocab and handwritten essays are untouched; switching back to paper restores the old behaviour.
- **Writing (computer):** typed by default everywhere (Writing page, one-tap starts, Today plan, Cambridge book writing, full and mini mocks). The exam screen copies the computer test: question left, answer box right, live word count, Part 1 / Part 2 buttons, one clock for both tasks, no spell-check, auto-submit at 0:00. Drafts are saved to `localStorage` on every keystroke and restored after a refresh; the page warns before closing with unsent work. Handwriting mode is still one tap away.
- **Listening:** 2 minutes to check at the end on computer (the real CD test), 10 minutes to transfer on paper.
- **Reading:** instruction wording drops "in boxes … on your answer sheet" on computer (`computerWording` in `lib/cambridge.ts`). The split screen, highlighting, flags and question navigator were already in the computer-test layout.
- **Speaking** is face to face in both formats, so it is unchanged.

## Full Band 8 rewrite of the whole answer
- **Every marked Writing task gets its whole answer rewritten at Band 8**, shown next to the original with a short "What changed" list. It keeps the task, the candidate's position, ideas and data, and corrects figures against the chart data in Task 1. Target length: 170–200 words for Task 1 and 270–320 for Task 2.
- **It is stored beside the mark, not inside it** (`tasks[i].fullRewrite` in the attempt's `details` JSON, along with the answer it was written from). Scores, criteria, errors, the weakest-paragraph rewrite, the mistake log and the vocab deck are not touched. Old attempts need no migration: they show a "Rewrite my whole answer" button.
- **It is a separate call after marking** (`/api/writing/rewrite`), so the marks appear first and a failed rewrite can never lose or change them. The copy-prompt flow asks for an optional `fullRewrite` field in the same JSON. Without it the marks still save, and the rewrite can be pasted on its own later.
- **Local model (gemma3:4b)**: if the rewrite comes back too short, the app retries once. A "Changes:" list that the model writes into the essay text is removed. Expect a weaker model answer than Claude gives.
- **Complete model answer when the app has none.** The built-in Task 1 questions store only a short overview, and Cambridge book tasks store nothing. For these, the rewrite call, the rewrite copy prompt and the marking copy prompt also ask for `modelAnswer`: the model's own complete Band 8 answer to the task, start to finish (introduction, overview and body paragraphs for Task 1; introduction, body paragraphs and conclusion for Task 2). Figures come only from the chart data, or from the student's answer when the book chart isn't available. Task 2 questions already have a stored model essay, so they don't ask for one.
- If the answer is edited after a rewrite, the old rewrite stays and is marked as based on the earlier version. Re-marking writes a fresh rewrite.

## Undo and overwrite for saved Listening/Reading results
- **Cambridge answer sheet (`/book`)**: after **Save result** there are two buttons. **Fix key & save again** reopens the sheet, and the next save overwrites the same result: same id and date, new score, and the mistakes and question stats are replaced, not added. **Undo save** deletes the result (two clicks).
- **Saving a book test that was saved before** (same `CAM…-T…-L/R` id, not part of a mock) asks first: replace the earlier result, keep both, or cancel. The in-app tests and the manual Official entry form keep their old behaviour (every save is a new attempt).
- **Partial answer key**: questions with no key count as wrong but the score is still out of 40, so a half-filled key gave a falsely low band. Saving with fewer than 40 keys now asks for confirmation first, and the number of keys entered is stored in the result.
- **Recent results on the Listening page** each have a small Delete button.
- **What a delete removes**: the attempt, its question results, its mistakes, and the "done" mark it gave the daily plan. Study minutes stay in the activity log, because the time was really spent. A replaced result keeps its earlier raw score and band in `details.previous`.
- **Limits**: only Listening and Reading results can be changed. Mock parts stay with their mock, and Writing and Speaking are not affected.

## Think mode (guided sentence building)
- **The rule: never show the answer, in "Questions only".** Since December 2026 this holds for "Questions only" mode (and always at level 4); see "Live suggestions" below for "Suggestions: On". Detectors (`lib/coach/rules.ts`) return a question, a clue and directions to choose between, never a correction. A test checks that the missing form does not appear in the text. Replies from Claude or Ollama go through `cleanCoachReply`, which removes quoted rewrites and "you could write…" lines before they are shown.
- **Instant and offline first.** Checking runs on rules in the app, because a local model takes too long for every sentence. Deeper AI questions are an optional button, and a copy prompt starts the same kind of conversation in claude.ai.
- **Tuned on real data.** The rules were tried on the marked mistakes in the log (about 7 in 10 are caught) and on the model answers in `content/` (about 4% of sentences are questioned). The rest needs a marker, so "nothing left to question" does not mean "correct". The student can always defend a sentence and keep it.
- **Levels.** 1 question, 2 location only, 3 number of weaknesses only, 4 whole paragraphs with self-assessment first. Three clean first drafts in a row move levels 1–2 up by one; level 4 is chosen at the start because it changes the page.
- **Storage.** One new table, `coach_sessions`, created on first use. No existing table changes. Finished answers become attempts with `kind: "coached"`, which the predicted score, band charts and criterion charts skip.
- **Word list.** `lib/coach/words.txt` (about 37,000 common words) plus the app's own content is used for spelling questions.
- **Live suggestions ("Suggestions: On", the default).** The student asked for Grammarly-style help while typing, with one hard rule: nothing in the text changes until they confirm it.
  - **Checking.** 600 ms after typing stops, the same instant rules run through the existing `/check` route, with `fixes: true`. A new request cancels the old one; a late reply for older text is dropped. "Questions only" calls the route without `fixes` and gets exactly the old reply (`questionsOnly()`).
  - **What shows.** Never the word still being typed, never a missing full stop, and remarks about a whole sentence only once it has ended (`liveFindings`).
  - **Replacements only where certain.** Detectors may return `fixes` (there/their, has/have, accounted for, a/an, "in year 2015", contractions, fixed collocations, irregular verbs, spelling one letter away). Where two forms can be right (rose/risen, "13%" or "13 percentage points") the options carry a note on when each fits. Where it is not certain (its/it's, vague words, comma splices), only the question is shown. A replacement may never add, drop or change a figure (`figuresKept`).
  - **Ask before replacing.** "Use this" opens a confirmation; only "Yes, replace" edits, and only that exact range, after checking the range still says what it said. The edit goes through `execCommand("insertText")` so the browser's own Ctrl+Z undoes it. Any edit inside or next to a suggestion drops it (`shiftForEdit`); edits elsewhere move it.
  - **The box.** A real `<textarea>` with a copy of the text behind it (same box, font, padding, wrapping) that draws the underlines. The box grows with the text instead of scrolling, so the two can't drift apart. Whole-sentence remarks have their own, lower layer so word underlines inside them stay visible.
  - **Learning.** Each accepted suggestion counts as one clue (so the level logic stays honest) and is saved in the sentence's state (`accepted`, `ignored`; both optional, so older sessions open unchanged). Look back lists them, before and after. The switch is remembered in the browser. The exam screen, mocks and Cambridge book writing never use Think mode, so they show no suggestions.
  - **Quality.** On the 1,082 sentences of the Task 2 model answers, live checking flags 4.3% and offers a replacement on none (`npx tsx scripts/coach-false-flags.ts`; target under 7%). Making replacements exposed two old bugs, now fixed: British "-ise" spellings were questioned as misspelt, and a second capital-letter finding in the same sentence was lost.
  - **harper.js was tried and not used.** It is Apache-2.0, runs offline in the browser, supports British English, and its worker loads under Next.js. But on the app's model answers it flagged 10.7% of good sentences until 15 of its rules were switched off (OxfordComma alone flagged 93). On the 95 marked mistakes in the log it found nothing real that the app's own rules missed (its 10 extra hits were lowercase sentence starts in stored fragments). That was not worth a 20 MB download.
  - **Layer 2 (AI phrases, sentence versions, next-phrase help) is not built yet.**

## Writing Task 1: every official visual, including "how it works" diagrams (Dec 2026)

The user asked for Writing practice that covers every task the real (Academic) test can set, and nothing that it doesn't.
- **What the test sets.** Task 1 is a graph, table, chart or diagram: line, bar, pie, table, two visuals together, maps, and diagrams of a process or of an object/system and how it works. Task 2 is an essay: opinion, discussion, advantages/disadvantages, problem/solution (causes, effects) and two-part questions. General Training letters are left out because this is the Academic module.
- **Audit.** All 76 Task 2 prompts and all 43 old Task 1 prompts already used official instruction wording (Task 1: "Summarise the information by selecting and reporting the main features…"). Nothing was removed. The gap was diagrams: there were only 5 linear/cyclic processes, and no diagrams of how something works.
- **New `diagram` type and `flow` visual.** A `flow` visual is boxes on a grid (up to 3 columns, 8 rows) joined by arrows that may carry labels or be dashed. Inputs are amber, outputs green and machine parts grey. Every "how it works" diagram uses it. Processes that branch or merge (cement → concrete, silk) use it too, so a `process` may be `process` or `flow` (enforced in `validate-content.ts`, which also checks that links name real nodes, that no node is left unconnected and that no two nodes share a cell). Phones scroll it sideways rather than shrinking the text.
- **15 new questions (T1-44…T1-58, `scripts/writing-src/t1_batch3.py`).** Production and manufacturing: cement and concrete, chocolate, sugar, olive oil, water treatment, glass recycling. Natural processes: water cycle, rock cycle, frog, silkworm and silk. How it works: pumped-storage hydroelectric power, solar water heating, refrigerator, geothermal power, desalination. Topics follow the kinds of diagram set in the exam; the drawings and figures are original.
- Think mode has its own plan questions and sentence slots for diagrams (purpose → parts → operation). The marker gets a text version listing every part and arrow.

## Multi-user accounts on PostgreSQL + Prisma (Dec 2026)

The user asked for the app to serve many people at once (ready for about 100), with their own login.
- **Accounts.** Open sign-up with email + password, no approval (the user's choice). Passwords: scrypt with a random salt. Sessions: a random 32-byte token in an httpOnly, SameSite=Lax cookie (Secure behind HTTPS); only its SHA-256 is stored, 30 days. 10 wrong passwords lock that email for 15 minutes (in memory).
- **Database.** PostgreSQL (the user's local server, database `ielts_system`) through **Prisma 7** (the user knows Prisma; Prisma 8 was skipped because it is a different, platform-oriented product). Drizzle and the SQLite runtime were removed; `better-sqlite3` stays only to read the old `data/ielts.db` once.
- **Isolation.** One shared database; every study table has `user_id` with `ON DELETE CASCADE`, and every query in `lib/` and `app/` filters on it. `tests/user-scope.test.ts` scans the source and fails on any Prisma call on a study table that does not mention `userId`. `proxy.ts` only checks that a session cookie exists (the Next.js "optimistic check"); the real check is `currentUserId()` in `lib/db`, which every data access goes through. Uploads live in `data/users/<id>/uploads/` and are served only from the signed-in user's folder.
- **Async data layer.** Reading the session cookie is async in Next.js 16, so every data function became async (done with a type-checker-driven codemod, then by hand).
- **First account.** It imports the old single-user SQLite data (ids renumbered, attempt links and upload folders remapped). The old files are left untouched. The import also saves the 29 Dec exam date that the single-user app used by default, so the owner's plan does not change.
- **Exam date.** After sign-up, a welcome screen asks for it; "I haven't booked an exam yet" skips. Without a date, the plan counts down from a 30-day window starting on the sign-up day (`planTarget()`); with one, it counts down to the exam as before.
- **Not done:** password reset by email (no mail service yet), an admin page, and rate limiting that survives a restart.
- Design and ER diagram: `docs/database.md`.

## Think mode removed (2026-12-27)

- The sentence-by-sentence writing helper (Writing → Think mode, `/writing/coach`, `lib/coach/`) was removed at the user's request: its suggestions were not strong enough to be worth keeping.
- Data is kept: the `coach_sessions` table stays in the schema, the import and the data download, and past answers written with it keep `kind = "coached"` (shown as "with help" and still left out of band averages).

## Personal progress summary (2026-12-27)

- "My progress" now opens with a summary per student: day N of the plan (to the exam date, or the 30-day plan), predicted overall band against the target, and one card per skill.
- A skill's level is the average of its last 3 score-predictive tests, rounded to a half band; "since you started" compares that with the first tests (never overlapping). Listening/Reading drills and Think-mode answers don't count, the same rule as `latestBands()`.
- "Work on next" names an untested skill first, otherwise the skill furthest below target.
- Pure logic in `lib/progress.ts` (tested in `tests/progress.test.ts`); old accounts without a `planStart` count the plan from their first attempt.
- Moved to the top of the Today page (right under the greeting) so it is the first thing after sign-in; it replaced the old "Where you stand" box, which showed only the latest single score. Shared loader: `lib/progress-data.ts`; component: `components/ProgressSummary.tsx`.

## Admin vs student accounts (2026-12-27)

- `users.role` is `student` (default) or `admin` (migration `user_roles`). The admin is a separate account that signs in with a username (`admin`), not the owner's study account, and has no study data at all.
- `currentUserId()` sends an admin to `/admin`, so every practice page and study API bounces them; admin code uses `isAdmin()` and `getPrisma()` directly. Sign-in sends an admin straight to `/admin`; the layout shows a two-item admin sidebar.
- The admin page lists students (joined, exam date, tests taken, last studied) and can change a student's email, set a new password (ends all their sessions) and reset their scores. No study detail is shown.
- AI marking (`engine`, `model`, `ollamaModel`) is app-wide, stored on the first admin's settings rows (`getAiSettings()` / `saveAiSettings()`), edited only on the admin page; `saveSettings()` never accepts those keys from a student.
- Students' Settings show only study settings, Account (sign out), My data downloads and Start again (reset). The claude.ai skill-history block was dropped from the UI.
- Login field accepts a username (type text) so `admin` can sign in; sign-up still requires an email.
- Create admins with `NEW_ACCOUNT_PASSWORD='…' npm run create-account -- <username> --admin`.

## Skill comparison chart and score reset (2026-12-27)

- The dashboard has "How your skills compare": one line per skill (fixed colours), each point the mean of that skill's last 3 score-predictive tests up to that date, carried forward, with the target as a dashed line. `levelHistory()` in `lib/progress.ts`.
- Reset (`lib/reset.ts`, `POST /api/reset`): one skill or everything. Deletes that scope's attempts (question results cascade), mistakes, study time, content-usage history and uploads; "writing"/"all" also clear Think-mode sessions; "all" also deletes mocks and restarts the 30-day plan. Keeps the account, settings and vocabulary.
- Confirmation: the user must pick the scope and type RESET; the dialog says it cannot be undone and offers the data download first. The API checks the word too.
- Admin page `/admin` (404 for everyone else): every account with joined date, exam date, test count, last study day, and the same reset per account. The API allows another account's id only for the admin.

## Old band chart removed; diagram images (2026-12-27)

- "Band per section over time" on My progress was removed: it plotted raw single scores with drills mixed in and disagreed with the dashboard. "How your skills compare" replaces it.
- `docs/diagrams/` holds PNG and SVG renders of the two Mermaid diagrams in `docs/database.md`; `npm run docs:diagrams` re-draws them (loads Mermaid from jsDelivr).

## Admin area layout, admin sign-in, sign-ups switch (2026-12-27)

- Admin has its own sign-in page (`/login/admin`, Username + Password). The student page refuses admin accounts and the admin page refuses students.
- Admin area split into pages: Students (table, "Manage" per student, "+ Add student"), a student page (email, new password, score reset as separate cards), Sign-ups (counts, share link, open/closed switch, recent joiners), Settings (marking).
- The admin can create student accounts (`POST /api/admin/users`); they start a 30-day plan and get the exam-date question at first sign-in. Works when public sign-ups are closed.
- `signupsOpen` is an app-wide admin setting; when closed, `/signup` says to ask the admin and the server action refuses.
- Every password field has a Show/Hide button (`components/PasswordInput.tsx`).

## Mock clock, weak spots (2026-12-27)

- The mock clock no longer counts from when the mock was created (an unfinished mock showed hours). It is a stopwatch from 0:00 at first open with Pause/Resume and Reset (confirmed), kept per mock in the browser's localStorage.
- The dashboard has "Your weak spots": Reading/Listening question types under 70% with 4+ answers (worst 3), plus the lowest Writing and Speaking criterion over the last 3 marked answers when below target, each with a Practise link. `weakSpots()` in `lib/progress.ts`; it replaced the single "weakest area" card on Today.

## High-band writing samples (2026-12-27)

- `/writing/samples` (linked from Writing and from "How to structure") lists 13 Band 8–8.5 model answers: one per official Academic Task 1 type (line, bar, pie, table, two charts, process, map, how it works) and one per Task 2 type (opinion, discussion, advantages/disadvantages, problem/solution, two-part). `/writing/samples/[id]` shows the question with its visual, the answer, word count, band, notes for each of the four criteria, one technique to copy, and a link to write the same question in the exam screen. Students only (`currentUserId()` sends admins to `/admin`).
- `content/writing-samples.json` (`WritingSample` schema) points each sample at a question already in the bank (`ref`), so prompts and visuals are not duplicated. Task 1 had no model answers, so the eight Task 1 texts are new; Task 2 reuses the bank's existing `modelAnswer` (an `answer` field can override it).
- Task 2 picks avoid stock phrases; T2-09 (the only true two-question essay) had "This essay will explain…" in its introduction, reworded in `writing-task2.json` itself so practice and samples agree.
- `validate-content` checks each sample: the ref exists and matches the task, 150+/250+ words, no common American spellings, no "This essay will", and every Task 1 and Task 2 type has a sample.
- Bands are labelled as estimates, with a note to learn the techniques rather than memorise sentences. `T1_TYPE_LABELS` moved to `lib/content-schemas.ts` (shared by Writing and the samples pages).
