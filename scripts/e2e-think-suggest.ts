/* End-to-end check of Think mode live suggestions. Start the app with `npm run dev` (on a copy of the database), then:
   BASE_URL=http://localhost:3510 npx tsx scripts/e2e-think-suggest.ts */
import { chromium, type Page } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3500";
const SENT = "People use there own cars and rent accounted to 35%.";
let failed = 0;
const chip = (p: Page, words: string, tone = "Grammar or spelling") => p.getByRole("button", { name: `${tone}: ${words}`, exact: true });
const check = (ok: boolean, what: string) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${what}`);
  if (!ok) failed++;
};

async function newSession(page: Page): Promise<string> {
  const r = await page.request.post(`${BASE}/api/writing/coach/new?task=2&level=1`, { maxRedirects: 0 });
  const loc = r.headers()["location"];
  if (!loc) throw new Error(`No session: ${r.status()}`);
  return loc;
}

async function startWriting(page: Page, url: string) {
  await page.goto(`${BASE}${url}`, { waitUntil: "networkidle" });
  for (const t of await page.locator("textarea[id^=plan-]").all()) await t.fill("my own short plan notes");
  await page.click('button:has-text("Start writing")');
  await page.waitForSelector("#sentence");
}

(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await startWriting(page, await newSession(page));
  const box = page.locator("#sentence");
  const value = () => box.inputValue();

  // 1. underlines appear by themselves, while focus and caret stay in the box
  await box.click();
  await page.keyboard.type(SENT, { delay: 25 });
  const t0 = Date.now();
  await page.waitForSelector("div[aria-hidden] span.underline", { timeout: 5000 });
  check(true, `underlines appeared ${Date.now() - t0} ms after typing stopped, with no button pressed`);
  check((await page.locator('div[aria-hidden] span[data-tone="grammar"]').count()) === 1 && (await page.locator('div[aria-hidden] span[data-tone="vocab"]').count()) === 1, "both mistakes are underlined: there own (red), accounted to (blue)");
  check(await page.evaluate(() => document.activeElement?.id === "sentence"), "focus stayed in the box");
  check(await page.evaluate(() => (document.getElementById("sentence") as HTMLTextAreaElement).selectionStart === 52), "the cursor did not move");
  check((await value()) === SENT, "the text is unchanged after checking");
  const [tb, bb] = await Promise.all([box.boundingBox(), page.locator("div[aria-hidden]").first().boundingBox()]);
  check(!!tb && !!bb && Math.abs(tb.x - bb.x) < 1 && Math.abs(tb.y - bb.y) < 1 && Math.abs(tb.width - bb.width) < 1 && Math.abs(tb.height - bb.height) < 1, "the underline layer sits exactly behind the box");
  await page.screenshot({ path: "screenshots/think-suggest-underlines.png" });

  // 2. "Use this" only asks
  await chip(page, "there own").click();
  await page.click('button:has-text("Use this")');
  check((await value()) === SENT, 'text unchanged after "Use this"');
  check(await page.locator("text=Replace “there own” with “their own”?").isVisible(), "a confirmation asks first");
  await page.screenshot({ path: "screenshots/think-suggest-confirm.png" });

  // 3. "No, keep mine" keeps it
  await page.click('button:has-text("No, keep mine")');
  check((await value()) === SENT, 'text unchanged after "No, keep mine"');

  // 4. "Yes, replace" changes only that range
  await page.click('button:has-text("Use this")');
  await page.click('button:has-text("Yes, replace")');
  check((await value()) === "People use their own cars and rent accounted to 35%.", 'only "there" changed, after "Yes, replace"');
  check(await page.evaluate(() => document.activeElement?.id === "sentence"), "focus is back in the box");

  // 5. Ctrl+Z restores it
  await box.focus();
  await page.keyboard.press("Control+z");
  check((await value()) === SENT, "Ctrl+Z restores the original words");

  // 6. keyboard only: Alt+Down opens the suggestion at the cursor, Escape closes it, Ignore hides it
  await chip(page, "accounted to", "Word choice").waitFor({ timeout: 5000 });
  await page.evaluate(() => (document.getElementById("sentence") as HTMLTextAreaElement).setSelectionRange(40, 40));
  await page.keyboard.press("Alt+ArrowDown");
  check(await page.evaluate(() => document.activeElement?.getAttribute("role") === "group"), "Alt+↓ opens the card and moves focus to it");
  check(await page.locator("text=accounted for").first().isVisible(), "the card shows the suggested words");
  await page.keyboard.press("Escape");
  check(await page.evaluate(() => document.activeElement?.id === "sentence"), "Escape returns to the box");
  await chip(page, "accounted to", "Word choice").click();
  await page.click('button:has-text("Ignore")');
  check((await chip(page, "accounted to", "Word choice").count()) === 0, "Ignore hides it");
  check((await value()) === SENT, "text unchanged after Ignore");

  // 7. a suggestion made for older text is dropped, not applied
  await chip(page, "there own").click();
  await page.click('button:has-text("Use this")');
  await page.evaluate(() => {
    const el = document.getElementById("sentence") as HTMLTextAreaElement;
    el.focus();
    el.setSelectionRange(16, 16); // after "there"
  });
  await page.keyboard.type(" very");
  check((await value()) === "People use there very own cars and rent accounted to 35%.", "typing goes in normally");
  check((await page.locator('button:has-text("Yes, replace")').count()) === 0, "the old suggestion and its confirmation are gone");

  // 8. Look back lists the accepted suggestion, before and after
  await page.click('button:has-text("Challenge my sentence")');
  await page.click('button:has-text("defend it")');
  await page.fill("#note", "I mean exactly this here");
  await page.click('button:has-text("Keep it and go on")');
  if (await page.locator("text=Quick choice").isVisible()) await page.click('button:has-text("Skip")'); // the occasional "which is stronger?" card
  await page.click('button:has-text("Look back")');
  const back = page.locator("section", { hasText: "Suggestions you accepted" });
  check(await back.isVisible(), "Look back shows “Suggestions you accepted”");
  check((await back.innerText()).includes("there own") && (await back.innerText()).includes("their own"), "with the words before and after");

  // 9. 390 px wide
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await startWriting(m, await newSession(m));
  await m.locator("#sentence").click();
  await m.keyboard.type(SENT, { delay: 15 });
  await m.waitForSelector("div[aria-hidden] span.underline", { timeout: 5000 });
  await chip(m, "there own").click();
  await m.click('button:has-text("Use this")');
  check(await m.evaluate(() => document.documentElement.scrollWidth <= 390), "no sideways scroll at 390 px");
  await m.locator("text=Replace “there own”").scrollIntoViewIfNeeded();
  await m.screenshot({ path: "screenshots/think-suggest-mobile.png" });

  // 10. "Questions only" is exactly the old page: no layer, no underlines
  await m.click('button:has-text("Questions only")');
  await m.locator("#sentence").fill("People use there own cars.");
  await m.waitForTimeout(1200);
  check((await m.locator("div[aria-hidden] span.underline").count()) === 0, "Questions only shows no underlines");
  check((await m.locator("text=Use this").count()) === 0, "Questions only shows no suggestions");
  await m.click('button:has-text("Challenge my sentence")');
  await m.waitForSelector("text=Look at");
  check(!(await m.locator("body").innerText()).includes("their own"), "Questions only still never gives the answer");
  await m.reload({ waitUntil: "networkidle" });
  check(await m.locator('button[aria-pressed="true"]:has-text("Questions only")').isVisible(), "the choice is remembered");

  check(errors.length === 0, `no page errors${errors.length ? ": " + errors.join("; ") : ""}`);
  await b.close();
  console.log(failed ? `${failed} FAILED` : "all passed");
  process.exit(failed ? 1 : 0);
})();
