// Draw the Mermaid diagrams in docs/database.md as pictures in docs/diagrams/ (PNG + SVG).
// Run: npm run docs:diagrams   (needs internet once per run to load Mermaid from jsDelivr)
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const DOC = path.join(process.cwd(), "docs", "database.md");
const OUT = path.join(process.cwd(), "docs", "diagrams");
const NAMES = ["system-overview", "er-diagram"];
const MERMAID = "https://cdn.jsdelivr.net/npm/mermaid@11.4.1/dist/mermaid.min.js";

const blocks = [...fs.readFileSync(DOC, "utf8").matchAll(/```mermaid\r?\n([\s\S]*?)```/g)].map((m) => m[1]);
if (blocks.length !== NAMES.length) throw new Error(`Expected ${NAMES.length} mermaid blocks in docs/database.md, found ${blocks.length}`);
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 2 });
await page.setContent(`<!doctype html><html><body style="margin:0;background:#fff"><div id="out" style="display:inline-block;padding:24px;background:#fff"></div></body></html>`);
await page.addScriptTag({ url: MERMAID });
await page.evaluate(() =>
  window.mermaid.initialize({ startOnLoad: false, theme: "default", securityLevel: "strict", fontFamily: "Segoe UI, Arial, sans-serif", er: { useMaxWidth: false }, flowchart: { useMaxWidth: false } }),
);
for (let i = 0; i < blocks.length; i++) {
  const svg = await page.evaluate(async ([src, id]) => {
    const { svg } = await window.mermaid.render(id, src);
    document.getElementById("out").innerHTML = svg;
    return svg;
  }, [blocks[i], `d${i}`]);
  fs.writeFileSync(path.join(OUT, `${NAMES[i]}.svg`), svg);
  await page.locator("#out").screenshot({ path: path.join(OUT, `${NAMES[i]}.png`) });
  console.log(`✓ docs/diagrams/${NAMES[i]}.png and .svg`);
}
await browser.close();
