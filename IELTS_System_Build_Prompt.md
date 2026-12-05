# Build prompt: IELTS Practice System (for Claude Code)

> Paste everything below this line into Claude Code, run from an empty project folder.

---

## Who I am and what I need

I'm Rupak, a developer in Nepal. I'm taking **IELTS Academic** at the end of December 2026 (target date **29 Dec 2026**; keep it configurable). I'm at about **Band 6.0** now and I need an **overall 7.5**. Build me a personal IELTS practice system I can run on my own machine and use every day for the next ~3 weeks.

My test format is **IELTS on computer (Writing on Paper)**:
- Listening: on computer, ~30 min, 4 parts, 40 questions
- Reading (Academic): on computer, 60 min, 3 passages, 40 questions
- Writing (Academic): prompt on screen, **answers handwritten on paper**, 60 min. Task 1 ≥150 words (~20 min), Task 2 ≥250 words (~40 min). Task 2 counts more.
- Speaking: face to face, 11–14 min, 3 parts

My daily time: **60 min at 1:30 pm** and **~60 min after 9 pm** (Nepal time, Asia/Kathmandu, UTC+5:45).

**Time pressure:** the first usable version has to work by **7 Dec 2026**. Ship in milestones (bottom of this prompt) and keep the app usable after every milestone.

---

## Deliverables

1. **A web app** (runs locally, mobile-friendly, so I can use it on my phone over LAN too)
2. **A content bank**: original IELTS-style practice content, written by you as JSON files at build time
3. **A Claude skill folder** (`skills/ielts-daily/SKILL.md` + `references/`) that I'll upload to claude.ai, plus a zipped `ielts-daily.skill`
4. **A README** with setup, how to add content, and how to run on my phone

---

## Tech stack

- **Next.js (App Router) + TypeScript + Tailwind**
- **SQLite** via Drizzle ORM (single file DB in `/data`, easy to back up)
- **Anthropic API** (`@anthropic-ai/sdk`, model `claude-opus-5-5` or `claude-sonnet-5-5`) for marking Writing/Speaking, key read from `.env.local` (`ANTHROPIC_API_KEY`). **The app must still fully work with no API key**: every marking screen gets a "Copy marking prompt" button that copies a ready-made prompt (rubric + task + my answer) to paste into claude.ai instead.
- No login. Single user. No external services besides the optional Anthropic API.

---

## Hard rules

1. **Never copy or scrape copyrighted test content** (Cambridge IELTS books, British Council IELTS Ready, IDP materials). For official tests, the app **links out** and I **enter my answers/score** manually. All content *inside* the app must be original, written by you in official IELTS style.
2. **Reading/Listening band predictions come only from official tests.** Your generated passages are for drilling question types, and the UI must label them "Drill — not score-predictive".
3. Writing/Speaking scores from Claude are **estimates**. Label them as such.
4. Every Reading answer key must give the **evidence sentence** from the passage, so a wrong key is easy to spot.
5. Use the official **May 2023 band descriptors** as the marking rubric. Write the criteria into `references/rubrics/*.md` in your own concise words (don't paste the official PDF text), and link to the source PDFs:
   - Writing: https://ielts.org/cdn/Guides/ielts-writing-band-descriptors.pdf
   - Speaking: https://ielts.org/cdn/ielts-guides/ielts-speaking-band-descriptors.pdf

---

## Scoring logic (implement exactly)

**Listening & Academic Reading raw → band** (official averages):

| Raw /40 | Band |
|---|---|
| 39–40 | 9 |
| 37–38 | 8.5 |
| 35–36 | 8 |
| 32–34 | 7.5 |
| 30–31 | 7 |
| 26–29 | 6.5 |
| 23–25 | 6 |
| 18–22 | 5.5 |
| 16–17 | 5 |
| 13–15 | 4.5 |
| 11–12 | 4 |

For partial drills (fewer than 40 questions), show **% correct** and a *scaled* band estimate, clearly marked "approx."

**Writing:** 4 criteria, equally weighted per task: Task Achievement (T1) / Task Response (T2), Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy. Task band = mean of the 4 criteria. Writing band ≈ (T1 + 2×T2) / 3, rounded to the nearest 0.5. Label it "estimate".

**Speaking:** 4 criteria: Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation (pronunciation can only be judged roughly from a transcript, so say so).

**Overall:** mean of the 4 sections. x.25 rounds **up** to x.5, x.75 rounds **up** to the next whole band, everything else rounds to the nearest 0.5.

**Target tracker:** show what I need for 7.5 overall (average ≥ 7.25), e.g. "With L 8 / R 7.5 / S 7, you need Writing ≥ 6.5".

---

## App features

### 1. Dashboard (home)
- Countdown to the exam date (from settings)
- **Today's plan** for the current session (day/night), based on the schedule below
- Latest band per section + predicted overall + gap to 7.5
- Streak + sessions done this week
- "Weakest 3 question types" from the tracker

### 2. Practice by type (individual skill practice)

**Reading**
- Pick a question type → get a passage + questions → timed (default 20 min/passage) → submit → auto-mark → evidence sentences shown for every answer
- The 11 Academic question types: Multiple choice (one / more than one answer), True/False/Not Given, Yes/No/Not Given, Matching information, Matching headings, Matching features, Matching sentence endings, Sentence completion, Summary/note/table/flow-chart completion, Diagram label completion, Short-answer questions
- Computer-test style UI: passage on the left, questions on the right, text highlighting, flag-for-review, question navigator at the bottom

**Listening**
- **Official test entry**: pick a source (Cambridge IELTS 17/18/19/20 Test 1–4, IELTS Ready mock, BC familiarisation test, or "Other") → link to the official source → I play the audio there and type my 40 answers in the app → I enter/paste the answer key from my book → auto-mark → raw → band
- Tag each wrong answer by question type + error reason (spelling, plural, distractor, missed it, word limit), and feed this into the tracker
- **Dictation/spelling drill**: browser `speechSynthesis` reads numbers, names, dates, addresses and spelled words (Part 1 style), and I type them. Label it a "Drill" (robotic voice, not exam-like).

**Writing**
- Task 1 and Task 2 prompt banks, filterable by type
- **Handwriting mode (default, since my real test is handwritten):** shows the prompt with an exam timer (20 min T1 / 40 min T2 / 60 min both) → I write on paper → I upload 1–3 **photos** of my sheet → the API reads the handwriting (vision) → shows the transcription for me to correct → marks it
- **Typed mode** as an option, with a live word count
- Marking output, stored per attempt:
  - band per criterion + short reason each
  - task band + Writing band estimate
  - top 5 errors with corrections (grammar, word choice, cohesion)
  - word count and handwriting legibility notes
  - **a rewrite of my weakest paragraph at Band 8**
  - 3 vocabulary upgrades to add to my vocab deck
- Task 1 visuals must be **rendered in the app** (SVG charts from JSON data: line, bar, pie, table, mixed, process diagram, map before/after)

**Speaking**
- Part 1: 4–5 questions from a topic. Part 2: cue card with a 1:00 prep timer and a 2:00 talk timer. Part 3: 4–5 follow-up discussion questions.
- **Record + transcribe** with the browser Web Speech API (Chrome). Also save the audio with MediaRecorder so I can replay it.
- Marking via API from the transcript + duration: band per criterion, fillers/hesitation count, words per minute, repeated words, grammar errors, better phrases. Pronunciation is flagged as "not reliably assessable from text".
- "Examiner mode": the app reads questions aloud via `speechSynthesis` so it feels like an interview

**Vocabulary**
- About 400 items in 10 topic sets (education, technology, environment, health, work, urbanisation, crime, globalisation, media, government spending) + Task 1 trend/comparison language + linking devices
- Each item has: word, meaning, collocations, IELTS-style example sentence, topic
- Spaced repetition (SM-2 or Leitner) with a 10–15 min daily review queue
- Upgrades suggested by Writing/Speaking marking get added to the deck automatically

### 3. Mock test mode
- **Full mock:** Listening (official, entered) → Reading (official, entered) → Writing (handwritten upload), with official timings and one continuous timer flow. Writing is marked at the end. A Speaking mock can be done separately the same day.
- **Mini mock (60 min):** 1 Reading passage (drill) + Writing Task 2 + Speaking Part 2
- Results page: section bands, overall, comparison with the previous mock

### 4. Performance tracker
- Line chart: band per section over time (official vs drill shown differently)
- Bar chart: **accuracy per question type** (Reading and Listening separately), sorted worst first
- Writing and Speaking: **criterion scores over time** (4 lines each)
- **Mistake log**: every error from every section, with type, my answer, correct answer, reason and date, filterable, plus a "Review mistakes" mode
- Time stats: minutes practised per day/section, plus the streak
- Export everything to CSV/JSON, and add a one-click DB backup

### 5. Settings
- Exam date, module (Academic / General Training: keep GT support in the data model even though I'm using Academic), booking body (British Council / IDP) which changes the official resource links shown, target band, session times, API key status

---

## Daily schedule built into "Today's plan"

Phases (relative to the exam date, default 29 Dec):
1. **6–7 Dec: Diagnostic.** BC IELTS on computer familiarisation test (L, R, W) + one Speaking mock
2. **8–18 Dec: Build.** The rotation below, with extra repetitions on the 3 weakest question types
3. **19–26 Dec: Mock week.** Full mocks on Sat 19 and Sat 26 Dec + one more on a free evening; review on the days in between
4. **27–28 Dec: Taper.** Mistake log, Task 1/2 structures, vocab. No new full tests

Weekly rotation (Nepal weekend = Saturday):

| Day | 1:30–2:30 pm (60 min) | After 9 pm (~60 min) |
|---|---|---|
| Sun, Tue, Thu | Writing T2 handwritten (40) + T1 (20) | Listening 2 parts (20) · Speaking P1–3 (25) · Vocab (15) |
| Mon, Wed, Fri | Reading: 1 timed passage (20) + review + 1 question-type drill | Rewrite from Writing feedback (20) · Listening 2 parts (20) · Speaking P2 (20) |
| Sat | Full Listening test (40) + review | Full Reading test (60) |

The plan should adapt: if a question type stays below 70% accuracy, schedule an extra drill of it.

---

## Content bank (write these yourself as JSON in `/content`)

Make a JSON schema for each content type first, then generate:

| Content | Amount |
|---|---|
| Writing Task 2 prompts | 30 (6 each: opinion, discussion, advantages/disadvantages, problem/solution, two-part question), each with a brief plan + one Band 8 model answer |
| Writing Task 1 visuals | 21 (3 each: line, bar, pie, table, mixed, process, map) with data JSON + a model overview + key features |
| Reading passages | 25 academic-style passages (~750–900 words), covering all 11 question types (each type ≥ 6 sets in total), with keys + evidence sentences |
| Speaking Part 1 topics | 30 topics × 4–5 questions |
| Speaking Part 2 cue cards | 40, each with a linked Part 3 set of 4–5 questions |
| Listening dictation items | 200 (names, numbers, dates, addresses, spelled words, common Part 1 vocabulary) |
| Vocabulary | ~400 items as described above |

Also make an **official resource list** (`content/official-sources.json`) of link-outs only:
- BC IELTS on computer familiarisation test: https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-on-computer/familiarisation-test
- BC IELTS Ready (free + Premium): https://takeielts.britishcouncil.org/take-ielts/prepare/ielts-ready/member
- IELTS.org Academic sample questions: https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test
- BC Academic Reading samples: https://takeielts.britishcouncil.org/take-ielts/prepare/sample-test-questions/reading/academic
- BC Listening samples: https://takeielts.britishcouncil.org/take-ielts/prepare/free-ielts-listening-practice-tests
- IDP IELTS Prepare Hub: https://ielts.idp.com/prepare/article-how-to-make-the-most-of-the-ielts-prepare-hub
- Cambridge IELTS 17–20 Academic (book, entry only: Test 1–4 each)

Generate content in batches, and **validate every file against its schema** (write a `npm run validate-content` script). Check answer keys: each evidence sentence must actually appear in its passage.

---

## Claude skill (`skills/ielts-daily/`)

Write a `SKILL.md` for claude.ai so I can say "ielts day", "mark my essay", "speaking mock", "ielts drill <type>" in normal Claude chat:
- **ielts day** → today's set based on the date, phase and rotation above (Writing prompt, Reading drill, Speaking cue card, vocab list)
- **mark my essay** (text or photo of handwriting) → full per-criterion marking in the same format as the app
- **speaking mock** → acts as the examiner, Parts 1–3, one question at a time, then marks the transcript
- **ielts drill <type>** → generates an original passage + questions of that type, with keys
- Keeps a simple history file reference so it doesn't repeat prompts (prompts referenced by ID from the same content bank)
- `references/`: rubrics (own words), question-type guides, essay structures, Task 1 language bank
- Package it as `ielts-daily.skill` (zip with `SKILL.md` at the top level)

---

## Milestones (build in this order; commit + tell me after each)

1. **M1, needed by 7 Dec:** project setup, DB, settings, dashboard skeleton, **Writing handwritten mode + marking (API + copy-prompt fallback)**, official-test score entry (L/R raw → band), basic tracker (band over time). Seed content: 10 Task 2, 7 Task 1, 5 Reading passages, 15 cue cards.
2. **M2:** Reading practice-by-type UI (computer-test style) with all 11 types, Listening answer-entry + error tagging, mistake log
3. **M3:** Speaking (record, transcribe, mark, examiner mode), vocab SRS, the rest of the content bank
4. **M4:** Mock test mode, full tracker charts, Today's plan with adaptive drills, export/backup
5. **M5:** Claude skill folder + `.skill` package, README, run-on-phone (LAN) instructions

## Quality checks before each milestone is "done"
- `npm run build` passes and there are no TypeScript errors
- `npm run validate-content` passes
- Unit tests for: raw→band conversion, overall rounding (6.25→6.5, 6.75→7, 6.125→6, 3.875→4), Writing band weighting, SRS scheduling
- Screenshots of the main screens at mobile and desktop width (use Playwright)
- The app works with **no** API key (fallback copy-prompt flow)

Ask me only if something blocks you. Otherwise make sensible choices and list them in `DECISIONS.md`.
