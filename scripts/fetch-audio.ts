/* Downloads the real Listening recordings (public domain) into public/listening-audio/.
   Usage: npm run fetch-audio   (safe to re-run: skips files you already have) */
import fs from "fs";
import path from "path";

const dir = path.join(process.cwd(), "content", "listening");
const out = path.join(process.cwd(), "public", "listening-audio");
fs.mkdirSync(out, { recursive: true });

(async () => {
  let got = 0, have = 0, failed = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json"))) {
    const t = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    for (const p of t.parts) {
      if (!p.audio) continue;
      const dest = path.join(out, p.audio.file);
      if (fs.existsSync(dest) && fs.statSync(dest).size > 10000) { have++; continue; }
      try {
        const res = await fetch(p.audio.remote);
        if (!res.ok) throw new Error(String(res.status));
        fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
        got++;
        console.log(`✓ ${p.audio.file}  ${p.title}`);
      } catch (e) {
        failed++;
        console.warn(`✗ ${p.audio.file}: ${(e as Error).message}`);
      }
    }
  }
  console.log(`\nDownloaded ${got}, already had ${have}, failed ${failed}.`);
  if (failed) process.exit(1);
})();
