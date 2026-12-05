/* Screenshots of the main screens at mobile and desktop width.
   Usage: start the app (npm run dev), then: BASE_URL=http://localhost:3000 npm run screenshots */
import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = path.join(process.cwd(), "screenshots");
const PAGES: [string, string][] = (process.env.PAGES ?? "")
  .split(",")
  .filter(Boolean)
  .map((p) => [p.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "home", p] as [string, string]);
const DEFAULT: [string, string][] = [
  ["dashboard", "/"],
  ["writing", "/writing"],
  ["writing-exam-t1", "/writing/exam?t1=T1-01&mode=hand"],
  ["writing-exam-map", "/writing/exam?t1=T1-07&mode=hand"],
  ["reading", "/reading"],
  ["reading-test", "/reading/R01"],
  ["listening", "/listening"],
  ["official-entry", "/official"],
  ["speaking", "/speaking"],
  ["vocab", "/vocab"],
  ["mock", "/mock"],
  ["tracker", "/tracker"],
  ["mistakes", "/tracker/mistakes"],
  ["settings", "/settings"],
];

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const viewports = { mobile: { width: 390, height: 844 }, desktop: { width: 1366, height: 900 } };
  for (const [vpName, vp] of Object.entries(viewports)) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: vpName === "mobile" ? 2 : 1 });
    const page = await ctx.newPage();
    for (const [name, url] of PAGES.length ? PAGES : DEFAULT) {
      const res = await page.goto(BASE + url, { waitUntil: "networkidle" });
      if (!res || res.status() >= 400) {
        console.warn(`! ${url} → ${res?.status()}`);
        continue;
      }
      await page.waitForTimeout(300);
      const file = path.join(OUT, `${name}-${vpName}.png`);
      await page.screenshot({ path: file, fullPage: true });
      console.log("✓", path.relative(process.cwd(), file));
    }
    await ctx.close();
  }
  await browser.close();
})();
