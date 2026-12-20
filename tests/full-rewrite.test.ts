import { describe, it, expect } from "vitest";
import { WritingMark, WritingMarkPaste, parseRewriteReply, extractJson, cleanRewrite } from "@/lib/marking-schemas";
import { WRITING_JSON_SHAPE, WRITING_JSON_SHAPE_WITH_REWRITE, rewriteCopyPrompt, writingCopyPrompt } from "@/lib/prompts";

const mark = {
  criteria: { ta: { band: 6, reason: "r" }, cc: { band: 6, reason: "r" }, lr: { band: 6, reason: "r" }, gra: { band: 6, reason: "r" } },
  errors: [],
  wordCount: 260,
  legibility: "typed",
  weakestParagraph: { original: "a", rewrite: "b", why: "c" },
  vocabUpgrades: [],
  overallComment: "x",
};

describe("full Band 8 rewrite", () => {
  it("old saved marks (no rewrite) still parse, with and without the paste extension", () => {
    expect(WritingMark.safeParse(mark).success).toBe(true);
    const p = WritingMarkPaste.safeParse(mark);
    expect(p.success && p.data.fullRewrite).toBe(undefined);
  });

  it("a pasted mark can carry the whole rewrite, split off from the mark", () => {
    const p = WritingMarkPaste.parse({ ...mark, fullRewrite: { rewrite: "Para 1\n\nPara 2", changes: ["clearer overview"] } });
    const { fullRewrite, ...rest } = p;
    expect(fullRewrite?.rewrite).toContain("Para 2");
    expect(WritingMark.parse(rest)).toEqual(WritingMark.parse(mark));
  });

  it("parses a rewrite reply as JSON, nested JSON or plain text", () => {
    expect(parseRewriteReply('Here:\n```json\n{"rewrite":"Essay text","changes":["a","b"]}\n```').changes).toEqual(["a", "b"]);
    expect(parseRewriteReply('```json\n{"fullRewrite":{"rewrite":"Essay","changes":[]}}\n```').rewrite).toBe("Essay");
    expect(parseRewriteReply("Just the essay.\n\nSecond paragraph.")).toEqual({ rewrite: "Just the essay.\n\nSecond paragraph.", changes: [] });
    expect(() => parseRewriteReply("   ")).toThrow();
  });

  it("strips a 'Changes:' list a model appended to the essay, but keeps real paragraphs", () => {
    expect(cleanRewrite("Para 1.\n\nPara 2.\n\nChanges:\n1. **Clearer overview**")).toBe("Para 1.\n\nPara 2.");
    expect(cleanRewrite("Para 1.\n\n**What changed:**\n- x")).toBe("Para 1.");
    expect(cleanRewrite("Intro.\n\nChanges in travel time were large.\nMore.")).toBe("Intro.\n\nChanges in travel time were large.\nMore.");
  });

  it("the copy-prompt JSON shape adds fullRewrite and keeps every marking field", () => {
    expect(WRITING_JSON_SHAPE_WITH_REWRITE).not.toBe(WRITING_JSON_SHAPE);
    expect(WRITING_JSON_SHAPE_WITH_REWRITE.startsWith(WRITING_JSON_SHAPE.slice(0, -2))).toBe(true);
    expect(WRITING_JSON_SHAPE_WITH_REWRITE).toMatch(/"fullRewrite": \{\n\s+"rewrite"/);
    const info = { task: 2 as const, promptText: "Some people think..." };
    expect(writingCopyPrompt("RUBRIC", info, "My essay", false)).toContain('"fullRewrite"');
    const rp = rewriteCopyPrompt("RUBRIC", info, "My essay");
    expect(rp).toContain("My essay");
    expect(rp).toContain("270–320 words");
    expect(() => extractJson('```json\n{"rewrite":"x","changes":[]}\n```')).not.toThrow();
  });
});

describe("complete model answer", () => {
  const t1 = { task: 1 as const, promptText: "The chart shows...", visualDescription: "Car 46%", wantModelAnswer: true };
  const t2 = { task: 2 as const, promptText: "Some people think..." };

  it("copy prompts ask for a complete model answer only when the app has none", () => {
    const mark1 = writingCopyPrompt("R", t1, "My report", false);
    expect(mark1).toContain('"modelAnswer"');
    expect(mark1).toContain("first word to the last");
    expect(rewriteCopyPrompt("R", t1, "My report")).toContain('"modelAnswer"');
    expect(writingCopyPrompt("R", t2, "My essay", false)).not.toContain('"modelAnswer"');
    expect(rewriteCopyPrompt("R", t2, "My essay")).not.toContain('"modelAnswer"');
  });

  it("the model answer travels through a pasted reply", () => {
    const r = parseRewriteReply('```json\n{"rewrite":"Mine","changes":[],"modelAnswer":"Intro.\\n\\nOverview."}\n```');
    expect(r.modelAnswer).toBe("Intro.\n\nOverview.");
    const p = WritingMarkPaste.parse({ ...mark, fullRewrite: { rewrite: "x", changes: [], modelAnswer: "Full answer" } });
    expect(p.fullRewrite?.modelAnswer).toBe("Full answer");
    expect(parseRewriteReply('```json\n{"rewrite":"Mine","changes":[]}\n```').modelAnswer).toBeUndefined();
  });
});
