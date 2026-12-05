/* Quick end-to-end check of the Reading UI: answer, highlight, flag, submit. BASE_URL required. */
import { chromium } from "playwright";
const BASE = process.env.BASE_URL ?? "http://localhost:3000";
(async () => {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 1366, height: 900 } });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${BASE}/reading/R01`, { waitUntil: "networkidle" });
  // highlight: select a range of the first paragraph
  await page.evaluate(() => {
    const p = document.querySelector('[data-para="A"]')!;
    const t = p.firstChild!.firstChild!;
    const r = document.createRange(); r.setStart(t, 2); r.setEnd(t, 40);
    const s = window.getSelection()!; s.removeAllRanges(); s.addRange(r);
  });
  await page.click('button:has-text("Highlight")');
  console.log("highlights:", await page.locator("mark.hl").count());
  await page.locator('input[name="q1"]').nth(1).check(); // FALSE
  await page.locator('input[name="q3"]').nth(0).check(); // TRUE
  await page.locator("#q-6 select").selectOption("ii");
  await page.locator("#q-11 input").fill("herbs");
  await page.locator("#q-2 button[title='Flag for review']").click();
  await page.screenshot({ path: "screenshots/reading-test-desktop.png" });
  await page.click('button:has-text("Submit")');
  await page.waitForSelector("text=correct ·");
  console.log("result:", await page.locator("text=correct ·").first().textContent());
  console.log("evidence marks:", await page.locator("mark[id^=ev-]").count());
  await page.screenshot({ path: "screenshots/reading-result-desktop.png" });
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await m.goto(`${BASE}/reading/R03?type=diagram_label`, { waitUntil: "networkidle" });
  await m.click('button:has-text("questions")');
  await m.screenshot({ path: "screenshots/reading-diagram-mobile.png" });
  console.log("page errors:", errors.length ? errors : "none");
  await b.close();
})();
