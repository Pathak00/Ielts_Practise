# IELTS Practice System

An IELTS Academic practice app for several users. Anyone can create an account with an email and a password; each person's scores, essays and recordings are private to them.

- It runs on your PC, and you can open it on your phone over Wi-Fi.
- Data is stored in PostgreSQL (database `IeltsSystem`) through Prisma. See [docs/database.md](docs/database.md) for the design and ER diagram.
- Claude marks your Writing and Speaking through the API if you have a key. Without a key, every marking screen offers **Copy marking prompt**: paste it into claude.ai, then paste the reply back.
- Folder: [`skills/ielts-daily`](skills/ielts-daily). A matching Claude skill (`dist/ielts-daily.skill`) gives you the same coach in ordinary claude.ai chats.

> **Honesty rules built in.**
> - Everything you need is inside the app: full Listening tests (real recordings), full Reading tests, Writing and Speaking. Official websites are listed only as optional extra practice.
> - Listening and Reading bands use the official raw-score table and are labelled *approx.*, because the tests are practice material, not official papers.
> - Writing and Speaking scores are always labelled **estimates**.
> - Reading, Writing and Speaking content is original. The real Listening recordings are **public-domain VOA Learning English** programmes (US government work) with original IELTS-format questions; each one links to its source page. Official Cambridge/British Council/IDP material is never copied. You can play the audio of a book **you own** inside the app (Mark an official test → "Play your own test audio here").

---

## 1. Setup (Windows, macOS or Linux)

You need **Node.js 20+** (22 LTS recommended) and **PostgreSQL** with an empty database (e.g. `IeltsSystem`).

```bash
npm install                          # also generates the Prisma client
npm run fetch-audio                  # downloads the Listening recordings (≈ 80 MB, once)
cp .env.local.example .env.local     # then fill in PG_USER, PG_PASSWORD, PG_PORT, PG_DATABASE
npm run db:deploy                    # creates the tables (prisma migrate deploy)
npm run dev                          # → http://localhost:3500
```

Open the app and **create an account**. The first account created takes over the data saved by the old single-user app (`data/ielts.db` and `data/uploads/`, which are left in place as they were). After signing up, the app asks for the exam date: with a date, the plan counts down to it; without one ("I haven't booked an exam yet"), you get a 30-day plan starting that day. Everything else is in **Settings**.

**Accounts:** sign-up is open (no approval). Passwords are stored salted and hashed (scrypt); a sign-in lasts 30 days on that browser; 10 wrong passwords lock that email for 15 minutes.

### Optional: in-app marking with Claude
Add your Anthropic API key to `.env.local`, then restart:

```
ANTHROPIC_API_KEY=sk-ant-...
IELTS_MODEL=claude-opus-5-5      # or claude-sonnet-5-5 (cheaper, faster)
```

With a key you get:
- **Transcribe handwriting**: photos of your answer sheets → text you can correct.
- **Mark with Claude**: Writing and Speaking marking.

You can also choose the model in Settings.

Without a key, everything still works:
1. Press **Copy marking prompt**.
2. Paste it into claude.ai (attach your handwriting photos if you have them).
3. Paste Claude's whole reply into **Paste Claude's reply**. The app reads the JSON block at the end and saves the marks.

### Free marking with a local AI (Ollama), with no subscription or API key
If [Ollama](https://ollama.com) is running, the app marks Writing and Speaking on your own PC: free, offline and private.

```bash
ollama pull gemma3:4b      # 3.4 GB; it can also read photos of handwriting
npm run ollama-check       # optional: marks three essays of known level to show how well it calibrates
```

Settings → **Who marks my Writing & Speaking** chooses the marker:
- **Automatic** (default): Claude API if a key is set, otherwise Ollama if it's running, otherwise copy & paste.
- Or pick **Claude API**, **Local AI** or **Copy & paste** yourself.

The local model is set in Settings, or with `OLLAMA_MODEL`. Ollama's address is `OLLAMA_URL` (default `http://localhost:11434`).

How good is it? Tested on a GTX 1650 (4 GB):

| Model | Band-8 essay | Band-6 essay | Band-4.5 essay | Time |
|---|---|---|---|---|
| gemma3:4b | 6.75 | 6.0 | 3.5 | 1.5–3.5 min |
| qwen2.5:3b | 6.75 | 6.75 | 4.5 | 15–100 s |

- **gemma3:4b** ranks essays in the right order and finds real errors, but it marks about **0.5–1 band too low**. Use it to track progress and get corrections, not as your true band.
- **3B models** can't tell a good essay from an average one, so don't use them.
- **Bigger models** (e.g. `gemma3:12b`) should be more accurate, but on a 4 GB GPU they run mostly on the CPU and take many minutes.
- **Calibration tip:** while you still have Claude, mark a few essays with both and note the difference.

Local results are labelled "marked by local AI, rough estimate ±1 band".

### Production mode (faster, uses less memory)
```bash
npm run build
npm start                            # also listens on your LAN at port 3000
```

---

## 2. Using it on your phone (LAN)

1. Connect the PC and the phone to the **same Wi-Fi**.
2. Start the app with `npm run dev` or `npm start`. Both listen on all network interfaces (`-H 0.0.0.0`).
3. Find your PC's local IP:
   - **Windows:** run `ipconfig` and use the "IPv4 Address" of your Wi-Fi adapter, e.g. `192.168.1.23`.
   - **macOS/Linux:** run `ipconfig getifaddr en0` or `hostname -I`.
4. On the phone, open **`http://192.168.1.23:3000`**, using your own IP.
5. If it doesn't load, allow Node.js through the firewall. On Windows, accept the "Allow access" prompt the first time, or run this once in an **admin** PowerShell:
   ```powershell
   New-NetFirewallRule -DisplayName "IELTS app 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
   ```
   Also make sure your Wi-Fi network is set to **Private**, not Public.
6. Optional: in Chrome's menu, choose **Add to Home screen** to get an app-like icon.

### Microphone on the phone (Speaking practice)
Browsers only allow the microphone on **secure pages**. `http://localhost` on the PC counts as secure; `http://192.168.x.x` on the phone does not. Choose one option:

- **A. Quickest (Android Chrome):**
  1. On the phone, open `chrome://flags/#unsafely-treat-insecure-origin-as-secure`.
  2. Add `http://192.168.1.23:3000`, enable the flag and relaunch Chrome.
- **B. HTTPS dev server:**
  1. Run `npm run dev:https`. Next.js creates a self-signed certificate.
  2. Open `https://192.168.1.23:3000` on the phone and accept the certificate warning.
  3. If the browser still blocks the microphone, use **mkcert**:
     1. Create a certificate for your IP:
        ```bash
        mkcert -install
        mkcert -key-file certificates/lan-key.pem -cert-file certificates/lan.pem 192.168.1.23 localhost
        npx next dev -H 0.0.0.0 -p 3000 --experimental-https --experimental-https-key certificates/lan-key.pem --experimental-https-cert certificates/lan.pem
        ```
     2. Install mkcert's root CA on the phone (`mkcert -CAROOT` shows where it is). On Android: Settings → Security → Install certificate → CA certificate.
- **C.** Practise Speaking on the PC at `http://localhost:3000`, and use the phone for everything else.

Live transcription uses the browser's speech recognition, so it needs **Chrome or Edge**. On other browsers, your audio is still recorded and you type the transcript afterwards. The Speaking page shows a banner when the microphone or transcription is unavailable.

---

## 3. Daily use

**Navigation.** On a computer there is a sidebar; on a phone, tabs at the bottom: **Today · Practise · Mock · Progress · Settings**.
- **Today** shows one **Up next** card with a Start button, plus a checklist for the afternoon and evening sessions. Tick items off as you finish them; the ticks are saved on that device.
- Every practice page opens with two or three large **Start** cards that pick a question you haven't done recently. The full question lists are under **"Or choose a specific …"**.


| Where | What |
|---|---|
| **Today** (home) | Countdown, today's plan for the day/night session (phase-aware weekly rotation plus automatic extra drills for question types under 70 %; one **Cambridge book test** each weekday, covering Listening, Reading, Writing and Speaking. Set your books in Settings), latest bands, predicted overall, target gap, streak, weakest 3 types |
| **Writing** | **76 Task 2 questions** and **43 Task 1 visuals** (line, bar, pie, table, mixed, process, map), including topics reported by test takers in 2026, all with plans/key features and model answers. Handwritten mode (default): timer → write on paper → photograph pages → transcription → correct it → mark. Typed mode is also available. Includes all Task 1 visuals as SVG charts and a structures page |
| **Reading** | **10 full tests** in the Cambridge book format (Reading Passage 1–3, exactly 13 + 13 + 14 = 40 questions, 60 min, the book's instruction wording, answer key at the end) and 31 single passages. Tests 9–10 follow the question mix of the newest Cambridge books (20–21): mostly summary/note completion, matching information and features, T/F/NG, Y/N/NG and multiple choice. Split screen, highlighter, flags, navigator and a timer. Results show the **evidence sentence** for every answer. Tag a reason for each mistake |
| **Listening** | **10 full tests with real recordings** (4 sections × 10 questions, heard once in exam mode, 2 minutes to check, then marked). Every section can also be practised alone with pause and speed control (recordings are slowed for learners, so 1.15× ≈ IELTS speed). After marking you get the transcript with each answer highlighted and a player to re-listen. **3 extra tests** with everyday conversations (forms, a map, bookings) read by the browser's voices. **Your Cambridge book** (Listening → "Have a Cambridge IELTS book?", or `/book`): choose the book and test, open each part's audio from the book's own links (`www.cambridge.org/ELT_IELTS17_t3_audio1` style, the pattern can be changed) in a small window, type your answers on the app's answer sheet, then enter the key from the back of the book to be marked. Answers and keys are saved on the device. Also works for Reading tests from the book. **Dictation drill:** 200 items |
| **Speaking** | **53 Part 1 topics** and **78 cue cards** with Part 3 questions, including the September–December 2026 topics reported by test takers. Parts 1–3 or a full mock with examiner mode (questions read aloud). Records audio, transcribes live, and lets you replay. Shows wpm, fillers and repeated words, then marks the transcript (pronunciation flagged as not reliably assessable from text) |
| **Vocab** | About 400 words in 12 topic sets with SM-2 spaced repetition (15 new a day). Upgrades suggested by your marking are added automatically |
| **Mock** | **Full:** Listening test → Reading test → handwritten Writing, on one clock, all inside the app. **Mini:** drill passage + Task 2 + Part 2. Results are compared with your previous mock |
| **Tracker** | Bands over time, accuracy per type, Writing/Speaking criterion lines, speaking rate, study time (per day, per section, day vs night), mistake log with review mode, CSV/JSON export |
| **Settings** | Exam date, target, session times, model, DB backup, exports, skill history |

Scoring:
- Raw → band uses the official averaged table.
- Writing band = (T1 + 2 × T2) ÷ 3, rounded to the nearest 0.5.
- Overall rounding: x.25 → x.5, x.75 → next band.

The details are in [`lib/scoring.ts`](lib/scoring.ts) and [`DECISIONS.md`](DECISIONS.md).

---

## 4. Backups

- **Settings → Download my data**: each user can download their own data as JSON.
- **`npm run backup`**: the whole database (every user) with `pg_dump`, into `data/backups/` (keeps the 30 newest). Set `PG_DUMP` in `.env.local` if `pg_dump` is not on your PATH. To back up straight to cloud storage, pass a folder:
  ```bash
  npm run backup -- "D:/OneDrive/IELTS-backups"
  ```
- **Restore:** `pg_restore --clean -d "IeltsSystem" data/backups/ielts-<date>.dump`.
- **Uploaded photos and recordings** are files in `data/users/<id>/uploads/`: back up that folder too.

---

## 5. Adding or changing content

All content is plain JSON in `content/`. The app re-reads it on every request, so no restart or migration is needed.

| File | Shape (see `lib/content-schemas.ts`; JSON Schemas in `content/schemas/`) |
|---|---|
| `writing-task2.json` | `{id: "T2-31", type: opinion\|discussion\|adv_disadv\|problem_solution\|two_part, topic, prompt, plan[], modelAnswer}` |
| `writing-task1.json` | `{id: "T1-22", type, title, prompt, data: {kind: line\|bar\|pie\|table\|process\|map\|mixed, …}, overview, keyFeatures[]}` |
| `reading/R26.json` | One passage: `{id, title, topic, paragraphs[{label, text}], questionSets[{id, type, instructions, wordLimit?, options?, summary?, diagram?, questions[{n, prompt, options?, answer[], evidence, explanation?}]}]}` |
| `speaking-part1.json` | `{id: "P1-31", topic, questions[]}` |
| `speaking-cuecards.json` | `{id: "CC-41", topic, title, bullets[], closing, part3[]}` |
| `dictation.json` | `{id: "D201", category: name\|number\|date\|address\|spelling\|vocab, say, answer, acceptable?[]}` |
| `vocab/<topic>.json` | `{id, word, meaning, collocations[], example, topic}`, seeded into the review deck automatically |
| `reading-tests.json` | Full Reading tests: `{id: "RT09", title, passages: [three passage ids]}` (questions are renumbered 1–40 automatically) |
| `listening/L04.json` | A Listening test written as a script (read by the browser's voices): 4 parts, each with `speakers`, `script` lines `{s, t}` or pauses `{pause, say?}`, and `questionSets` (form/note/table/flow-chart/summary/sentence completion, MCQ, matching, map labelling with `map`, short answer) |
| `listening/RL09.json` | A real-recording test. Don't write these by hand: write `scripts/listening-src/RL09.src.json` (questions + which VOA programme) and run `python scripts/listening-src/build_real.py scripts/listening-src/RL09.src.json`, then `npm run fetch-audio`. New programmes can be added to the cache with `python scripts/listening-src/voa_grab.py <section-id…>` |
| `official-sources.json` | Links and books for official tests (optional extra practice) |

Rules:
- Every Reading answer needs an `evidence` string copied **verbatim** from the passage; every Listening answer needs one copied from a single line of the script/transcript (it is highlighted after marking).
- Answer keys may contain alternatives (`"ten / 10"`) and optional words (`"(the) river"`).
- `mcq_multi` answers list each correct letter, and each letter scores 1 mark.

Check your content after editing:
```bash
npm run validate-content            # schema, evidence-in-passage, word limits, options, gaps
npm run validate-content -- --strict   # also checks the full bank targets
```

Writing questions can be added in `scripts/writing-src/*.py` (lists of Python dicts) and merged with `python scripts/writing-src/merge.py`.

Reading passages can also be written in a compact form in `scripts/reading-src/*.py` and built with `python scripts/reading-build.py scripts/reading-src/<file>.py`. The builder numbers the questions and adds the standard IELTS instructions.

After changing content, run `npm run package-skill` so the Claude skill's reference catalogue matches.

---

## 6. The Claude skill (`ielts-daily`)

```bash
npm run package-skill      # regenerates skills/ielts-daily/references/* and writes dist/ielts-daily.skill
```

Upload `dist/ielts-daily.skill` in claude.ai under **Settings → Capabilities → Skills**. Then in any chat:

- **"ielts day"**: today's set for your phase and weekday: a Writing prompt, a Reading drill type, a cue card and a vocab list.
- **"mark my essay"** (paste text or attach a photo of your handwriting): per-criterion marking in the same JSON format as the app, so you can paste it into **Paste Claude's reply**.
- **"speaking mock"**: Claude acts as the examiner for Parts 1–3, one question at a time, then marks the transcript.
- **"ielts drill tfng"** (or any type): a new original passage with questions, then a key with evidence sentences.

To stop the skill repeating prompts you have already done in the app:
1. Go to Settings → **Copy skill history**.
2. Save the block as `ielts-history.md`.
3. Attach it in chat, or keep it in a Claude Project.

The skill appends an updated block to every reply.

---

## 7. Development

```bash
npm run lint               # TypeScript check
npm test                   # unit tests (scoring, rounding, writing weighting, answer matching, SRS)
npm run build              # production build
npm run screenshots        # Playwright screenshots at mobile and desktop widths → screenshots/
```

`BASE_URL=http://localhost:3100 PAGES="/,/reading" npm run screenshots` targets another server or a different set of pages. Git Bash users should add `MSYS_NO_PATHCONV=1`.

- **Project layout:** `app/` (pages + API routes), `lib/` (scoring, schedule, SRS, DB, prompts), `components/`, `content/`, `scripts/`, `skills/`.
- **Design choices:** listed in [`DECISIONS.md`](DECISIONS.md).
