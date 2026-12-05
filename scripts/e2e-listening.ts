/* Smoke test for the in-app Listening and full Reading tests. BASE_URL=http://localhost:3200 npx tsx scripts/e2e-listening.ts */
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));

  await page.goto(`${BASE}/listening`);
  await page.screenshot({ path: "screenshots/listening-hub.png", fullPage: true });

  // Part 2 (map) in practice mode
  await page.goto(`${BASE}/listening/test/L01?part=2&mode=practice`);
  await page.screenshot({ path: "screenshots/listening-intro.png" });
  await page.getByRole("button", { name: /Start listening/ }).click();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: "screenshots/listening-playing.png", fullPage: true });
  // answer: 11 B (radio), 16 A via select
  await page.locator('input[name="q11"]').nth(1).check();
  await page.locator("#q-16 select").selectOption("A");
  await page.locator("#q-18 select").selectOption("D");
  await page.getByRole("button", { name: "Submit" }).click();
  await page.waitForSelector("text=/correct ·/");
  await page.screenshot({ path: "screenshots/listening-result.png", fullPage: true });
  const summary = await page.locator("text=/correct ·/").first().innerText();
  console.log("Part 2 result:", summary);

  // Real recording: audio element plays the downloaded file
  await page.goto(`${BASE}/listening/test/RL03?part=4&mode=practice`);
  await page.getByRole("button", { name: /Start listening/ }).click();
  await page.getByRole("button", { name: /Skip pause/ }).click();
  await page.waitForTimeout(2500);
  console.log("RL03 audio:", await page.evaluate(() => { const a = document.querySelector("audio") as HTMLAudioElement; return `${a.src.split("/").pop()} t=${a.currentTime.toFixed(1)} rate=${a.playbackRate}`; }));
  await page.locator('[aria-label="Answer 34"]').fill("mice");
  await page.getByRole("button", { name: "Submit" }).click();
  await page.waitForSelector("text=/correct ·/");
  console.log("RL03 P4:", await page.locator("text=/correct ·/").first().innerText());

  // Full test page renders 40 navigator buttons
  await page.goto(`${BASE}/listening/test/L02`);
  await page.getByRole("button", { name: /Start the test/ }).click();
  await page.waitForTimeout(800);
  const nav = await page.locator(".sticky.bottom-14 button").count();
  console.log("L02 navigator buttons:", nav);
  await page.locator('[aria-label="Answer 1"]').fill("Mullion");
  await page.getByRole("button", { name: "Submit" }).click();
  await page.waitForSelector("text=/correct ·/");
  console.log("L02:", await page.locator("text=/correct ·/").first().innerText());

  // Full reading test
  await page.goto(`${BASE}/reading/test/RT01`);
  await page.screenshot({ path: "screenshots/reading-full.png" });
  console.log("RT01 navigator:", await page.locator(".sticky.bottom-14 button").count());
  await page.getByRole("button", { name: /Part 3/ }).click();
  await page.getByRole("button", { name: "Submit" }).click();
  await page.waitForSelector("text=/correct ·/");
  console.log("RT01:", await page.locator("text=/correct ·/").first().innerText());

  console.log(errors.length ? "PAGE ERRORS:\n" + errors.join("\n") : "no page errors");
  await browser.close();
})();
