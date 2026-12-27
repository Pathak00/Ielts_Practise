import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Every Prisma query on a study table must be limited to the signed-in user. This scans the source for
// `db.<model>.<op>(` calls and checks that each one mentions userId (or uid) within the call.
const STUDY_MODELS = ["setting", "attempt", "questionResult", "mistake", "vocabCard", "activity", "mock", "contentUsage", "coachSession"];
const OPS = /\.(findMany|findFirst|findUnique|count|groupBy|aggregate|updateMany|update|upsert|deleteMany|delete|create|createMany)\(/;

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === "generated" || d.name === "node_modules" ? [] : files(p);
    return /\.(ts|tsx)$/.test(d.name) ? [p] : [];
  });
}

/** The text of the call starting at `start` (up to its matching closing parenthesis). */
function callText(src: string, start: number): string {
  let depth = 0;
  for (let i = src.indexOf("(", start); i < src.length; i++) {
    if (src[i] === "(") depth++;
    else if (src[i] === ")" && --depth === 0) return src.slice(start, i + 1);
  }
  return src.slice(start);
}

describe("every study-data query is scoped to one user", () => {
  const root = path.resolve(__dirname, "..");
  const sources = [...files(path.join(root, "lib")), ...files(path.join(root, "app"))].filter((f) => !f.endsWith("legacy-import.ts"));
  const re = new RegExp(`\\b(?:db|tx)\\.(${STUDY_MODELS.join("|")})${OPS.source}`, "g");
  const unscoped: string[] = [];
  let checked = 0;
  for (const f of sources) {
    const src = fs.readFileSync(f, "utf8");
    for (const m of src.matchAll(re)) {
      checked++;
      if (!/\b(userId|uid)\b/.test(callText(src, m.index!))) unscoped.push(`${path.relative(root, f)}:${src.slice(0, m.index).split("\n").length} ${m[0]}`);
    }
  }
  it("finds the queries", () => expect(checked).toBeGreaterThan(40));
  it("has no query without userId", () => expect(unscoped).toEqual([]));
});
