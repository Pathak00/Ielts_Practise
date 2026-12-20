import "server-only";
import fs from "fs";
import path from "path";
import { CONTENT_DIR } from "../content";

const g = globalThis as unknown as { __coachLexicon?: Map<string, number> };

/** About 30,000 common words (British and American spellings) plus every word in the app's own content. */
export function lexicon(): Map<string, number> {
  if (g.__coachLexicon) return g.__coachLexicon;
  const m = new Map<string, number>();
  for (const w of fs.readFileSync(path.join(process.cwd(), "lib", "coach", "words.txt"), "utf8").split(/\s+/)) if (w) m.set(w, 2);
  const walk = (dir: string) => {
    for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) {
        if (f.name !== "schemas") walk(p);
      } else if (f.name.endsWith(".json"))
        for (const w of fs.readFileSync(p, "utf8").replace(/\\[nrt]/g, " ").toLowerCase().match(/[a-z]+/g) ?? []) m.set(w, (m.get(w) ?? 0) + 1);
    }
  };
  walk(CONTENT_DIR);
  g.__coachLexicon = m;
  return m;
}
