// Which Cambridge IELTS book test to do next, for each skill. Pure: the caller passes what has been used.
// Each book has Tests 1–4; every test has Listening, Reading, Writing and Speaking. A test counts as done for a
// skill once an attempt was saved with its id (CAM19-T2-L etc.).

export type CamSkill = "listening" | "reading" | "writing" | "speaking";
export const CAM_SKILLS: CamSkill[] = ["listening", "reading", "writing", "speaking"];
const LETTER: Record<CamSkill, string> = { listening: "L", reading: "R", writing: "W", speaking: "S" };

/** The newest book offered in the app. */
export const CAM_NEWEST = 21;
export const DEFAULT_CAM_BOOKS = [21, 20, 19, 18, 17, 16, 15];

export const camId = (book: number, test: number, skill: CamSkill) => `CAM${book}-T${test}-${LETTER[skill]}`;
export const camLabel = (book: number, test: number) => `Cambridge IELTS ${book}, Test ${test}`;

export interface CamPick {
  book: number;
  test: number;
  skill: CamSkill;
  id: string;
  /** true when every test in the chosen books is done and this is a repeat (least recently done). */
  repeat: boolean;
}

/** "21, 20 19" → [21, 20, 19]; keeps the order given, drops duplicates and numbers outside 1–CAM_NEWEST. */
export function parseBooks(text: string): number[] {
  const out: number[] = [];
  for (const m of text.match(/\d+/g) ?? []) {
    const n = Number(m);
    if (n >= 1 && n <= CAM_NEWEST && !out.includes(n)) out.push(n);
  }
  return out;
}

/** Next test for a skill: books in the order given (newest first by default), Tests 1–4; never-done first. */
export function nextCamTest(skill: CamSkill, books: number[], used: Map<string, string>): CamPick | null {
  if (!books.length) return null;
  const all = books.flatMap((book) => [1, 2, 3, 4].map((test) => ({ book, test, id: camId(book, test, skill) })));
  const fresh = all.find((x) => !used.has(x.id));
  if (fresh) return { ...fresh, skill, repeat: false };
  const oldest = [...all].sort((a, b) => used.get(a.id)!.localeCompare(used.get(b.id)!))[0];
  return { ...oldest, skill, repeat: true };
}

export function camHref(p: { book: number; test: number; skill: CamSkill }): string {
  const q = `book=${p.book}&test=${p.test}`;
  if (p.skill === "writing") return `/writing/book?${q}`;
  if (p.skill === "speaking") return `/speaking/book?${q}`;
  return `/book?section=${p.skill}&${q}`;
}

/** "Cambridge IELTS 19 Academic" + "Test 2" (how book Listening/Reading attempts are titled) → id. */
export function camIdFromTitle(section: string, title: string | null): string | null {
  const m = title?.match(/^Cambridge IELTS (\d+) Academic — Test (\d)/);
  if (!m || (section !== "listening" && section !== "reading")) return null;
  return camId(Number(m[1]), Number(m[2]), section);
}
