import { describe, it, expect } from "vitest";
import { nextCamTest, parseBooks, camHref, camIdFromTitle, camId } from "../lib/cambridge-plan";
import { planFor, type CamPicks } from "../lib/schedule";
import { parseCueCard, parseBookSpeaking } from "../lib/book-speaking";

describe("Cambridge book plan", () => {
  it("parses the books setting", () => {
    expect(parseBooks("21, 20 19,19, 0, 99")).toEqual([21, 20, 19]);
    expect(parseBooks("")).toEqual([]);
  });

  it("picks the first test not done, newest book first", () => {
    const used = new Map([[camId(20, 1, "reading"), "2026-12-01"]]);
    expect(nextCamTest("reading", [20, 19], used)).toMatchObject({ book: 20, test: 2, repeat: false });
    expect(nextCamTest("listening", [20, 19], used)).toMatchObject({ book: 20, test: 1 });
    expect(nextCamTest("reading", [], used)).toBeNull();
  });

  it("repeats the least recently done test when all are done", () => {
    const used = new Map([1, 2, 3, 4].map((t) => [camId(18, t, "writing"), `2026-12-0${5 - t}`] as [string, string]));
    expect(nextCamTest("writing", [18], used)).toMatchObject({ book: 18, test: 4, repeat: true });
  });

  it("links each skill to its page and reads old book titles", () => {
    expect(camHref({ book: 19, test: 2, skill: "listening" })).toBe("/book?section=listening&book=19&test=2");
    expect(camHref({ book: 19, test: 2, skill: "writing" })).toBe("/writing/book?book=19&test=2");
    expect(camHref({ book: 19, test: 2, skill: "speaking" })).toBe("/speaking/book?book=19&test=2");
    expect(camIdFromTitle("reading", "Cambridge IELTS 17 Academic — Test 3")).toBe("CAM17-T3-R");
    expect(camIdFromTitle("writing", "Cambridge IELTS 17 Academic — Test 3")).toBeNull();
  });

  it("puts a book test in the plan on every weekday and covers all four skills", () => {
    const cam: CamPicks = Object.fromEntries(
      (["listening", "reading", "writing", "speaking"] as const).map((skill) => [skill, { book: 20, test: 1, skill, id: camId(20, 1, skill), repeat: false }]),
    );
    const skills = new Set<string>();
    // 2026-12-13 (Sunday) … 2026-12-19 (Saturday) are build-phase days for a 29 Dec exam.
    for (let d = 13; d <= 19; d++) {
      const p = planFor(`2026-12-${d}`, "2026-12-29", [], cam);
      const items = [...p.day, ...p.night].filter((i) => i.cambridge);
      if (d !== 19) expect(items.length).toBeGreaterThan(0);
      for (const i of items) skills.add(i.href.split("?")[0] + (i.href.match(/section=\w+/)?.[0] ?? ""));
    }
    expect(skills).toEqual(new Set(["/booksection=listening", "/booksection=reading", "/writing/book", "/speaking/book"]));
  });

  it("uses Cambridge tests for the diagnostic and leaves the plan alone without books", () => {
    const cam: CamPicks = { listening: { book: 21, test: 1, skill: "listening", id: "CAM21-T1-L", repeat: false } };
    const p = planFor("2026-12-06", "2026-12-29", [], cam);
    expect(p.day[0].href).toBe("/book?section=listening&book=21&test=1");
    expect(p.day[1].href).toBe("/reading?go=test");
    expect(planFor("2026-12-14", "2026-12-29").day.some((i) => i.cambridge)).toBe(false);
  });
});

describe("Speaking questions typed from a book", () => {
  it("reads a topic card", () => {
    expect(parseCueCard("Describe a park you like.\nYou should say:\n- where it is\n- when you go\nand explain why you like it.")).toEqual({
      title: "Describe a park you like.",
      bullets: ["where it is", "when you go"],
      closing: "and explain why you like it.",
    });
  });
  it("keeps only questions in Parts 1 and 3", () => {
    const parts = parseBookSpeaking({ p1: "Parks\nDo you like parks?\nWhy?", p2: "", p3: "Public spaces\nShould parks be free?" }, "CAM20-T1-S");
    expect(parts.map((p) => p.part)).toEqual([1, 3]);
    expect(parts[0]).toMatchObject({ title: "Parks", questions: ["Do you like parks?", "Why?"] });
    expect(parts[1].questions).toEqual(["Should parks be free?"]);
  });
});
