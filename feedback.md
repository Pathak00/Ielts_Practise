Add live, Grammarly-style writing suggestions to Think mode in this IELTS app. Nothing in my text may ever change until I confirm it.

## Read first

- AGENTS.md, and the "Think mode" section of DECISIONS.md
- app/writing/coach/[id]/ThinkMode.tsx (UI; the Sentence component holds the textarea)
- lib/coach/rules.ts (instant detectors, with start/end positions)
- lib/coach/store.ts, session.ts, prompts.ts, ai.ts
- lib/marker.ts (picks the engine: Claude API, Ollama or copy/paste)
  The repo has uncommitted work. Do not reset, stash, checkout or discard anything. Back up data/ielts.db before you test.

## The problem

I only get feedback after I press "Challenge my sentence", and it only asks questions. I want suggestions while I type, like Grammarly: the better word, phrase or full sentence. It must ask me before it replaces anything.

## What I want

1. Live checking
   - Check about 600 ms after I stop typing. No button needed.
   - Underline problems inside the writing box: red = grammar/spelling, blue = vocabulary/phrase, purple = whole sentence.
   - Don't flag the word I am still typing, or a missing full stop while the sentence is unfinished.
   - Typing must never lag, lose focus or move the cursor.

2. Suggestion card (click an underline, or use the keyboard)
   - My words, then the suggested words, with the difference highlighted.
   - One short reason in simple English, and the IELTS criterion it helps.
   - For vocabulary and phrases: 2-3 options, each with a note on when it fits.
   - Buttons: "Use this", "Ignore", "Why?". "Why?" opens the existing question and clue from rules.ts.

3. Ask before replacing
   - "Use this" must NOT replace straight away. First show a small confirmation: Replace "X" with "Y"? [Yes, replace] [No, keep mine].
   - Change the text only after "Yes, replace", and only that exact range.
   - No auto-correct, no "accept all", no replacing on Tab or Enter while typing.
   - Ctrl+Z must undo a replacement.
   - If I edited the text after the suggestion was made, check it still matches. If not, discard it.
   - "Ignore" hides that suggestion for the rest of the session.

4. Sentence recommendations
   - When I finish a sentence (. ? !) or pause for about 2 seconds, offer 1-2 stronger versions of it.
   - Keep MY idea, position and figures. Aim for natural Band 7-8 English, not showy words.
   - If my sentence is already good, say so and suggest nothing.

5. Next-phrase help
   - If I stop mid-sentence for about 4 seconds, offer 2-3 short ways to continue (max 6 words each) that fit this sentence's job and my plan.
   - Show them below the box, never as text inside it. Clicking one also asks before inserting.

## How to build it

- Layer 1, instant and offline: grammar, spelling, punctuation.
  - Extend the detectors in rules.ts with an optional list of replacements where the fix is certain (there/their, has/have, accounted for, a/an, "in year 2015"). If it isn't certain, show only the question.
  - Evaluate harper.js (offline grammar checker, runs in the browser) to widen coverage. Check its current docs, licence, British English support and Next.js compatibility before using it. If it doesn't fit, tell me and propose an alternative. Don't send my text to a third-party service without asking me.
- Layer 2, AI: phrases, sentence versions, next-phrase help.
  - Use resolveEngine() from lib/marker.ts and zod-validated JSON, like lib/coach/ai.ts.
  - Put this in new prompts and a new route. Don't reuse cleanCoachReply here: it removes rewrites on purpose.
  - Cancel the old request when I type again, cache by sentence, allow one request at a time, and drop late replies.
  - Local Ollama can be slow. Show a quiet "thinking" state and never block Layer 1. If it usually takes over 10 seconds, request AI suggestions only when I click "Suggest a better sentence".
  - With no engine, Layer 1 must still work fully. Say in one line how to turn on AI suggestions.
- The model returns the exact original text, not positions. Find the range in code, and drop the suggestion if the text isn't found exactly once.
- Task 1: give the AI the chart data. Never let a suggestion add or change a figure. If my figure looks wrong, ask me to re-check the chart.
- Keep a real <textarea> with a highlight layer behind it that matches font, padding, wrapping and scroll. If you choose another approach, explain why first.

## Keep me learning

- Add a switch in Think mode: "Suggestions: On / Questions only". Default On, remembered. "Questions only" keeps today's behaviour exactly.
- Level 4 (Independent) always uses Questions only.
- Save each suggestion I accept or ignore in the session state, and show "Suggestions you accepted" on the Look back page with before and after.
- Never show suggestions on the timed exam screen, in mock tests or in Cambridge book writing. The real exam has none.

## Don't break

- Sessions saved before this change must still open. New fields are optional.
- No changes to existing database tables.
- Attempts with kind "coached" stay out of band charts and the predicted score.
- Use relative redirects only, never new URL(path, req.url). The server runs on 0.0.0.0 and that breaks the browser.
- Use the existing styles. It must work at 390 px wide and with the keyboard only.

## Test before you say it's done

- Unit tests: replacements hit the right range, outdated suggestions are dropped, repeated words are handled, no figure is changed.
- Run the detectors on the model answers in content/writing-task2.json and report how many good sentences get flagged. Keep it under 7%.
- Browser test with Playwright, server started by "npm run dev": type "People use there own cars and rent accounted to 35%." Confirm that underlines appear without a button, text is unchanged after "Use this", text is unchanged after "No, keep mine", it changes only after "Yes, replace", and Ctrl+Z restores it.
- Run npm run lint, npm test and npm run build.
- Update README.md, DECISIONS.md and any test that says Think mode never shows an answer. That is now true only for "Questions only".

## Order

Show me a short plan first: the approach for the text box, the grammar library decision, and the files you will change. Wait for my OK. Then build Layer 1, let me try it, and add Layer 2 after that.
