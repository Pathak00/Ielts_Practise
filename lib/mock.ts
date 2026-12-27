import "server-only";
import { userDb } from "./db";
import { getPassages, getTask1, getTask2, getCueCards, getListeningTests, getReadingTests } from "./content";
import { pickFresh, latestBands } from "./data";
import { overallBand, type Section } from "./scoring";
import { getSettings } from "./settings";

export type MockType = "full" | "mini";
export interface MockState {
  t1?: string;
  t2?: string;
  passage?: string;
  cueCard?: string;
  listeningTest?: string;
  readingTest?: string;
}
export interface MockStep {
  key: string;
  section: Section;
  label: string;
  minutes: number;
  href: string;
  note: string;
}

export async function createMock(type: MockType): Promise<number> {
  const state: MockState =
    type === "full"
      ? { t1: (await pickFresh(getTask1()))?.id, t2: (await pickFresh(getTask2()))?.id, listeningTest: (await pickFresh(getListeningTests().filter((t) => t.kind === "real")))?.id ?? (await pickFresh(getListeningTests()))?.id, readingTest: (await pickFresh(getReadingTests()))?.id }
      : { passage: (await pickFresh(getPassages()))?.id, t2: (await pickFresh(getTask2()))?.id, cueCard: (await pickFresh(getCueCards()))?.id };
  const { db, uid } = await userDb();
  const r = await db.mock.create({ data: { userId: uid, type, status: "in_progress", state: state as object, createdAt: new Date().toISOString() }, select: { id: true } });
  return r.id;
}

export async function stepsFor(id: number, type: MockType, st: MockState): Promise<MockStep[]> {
  const computer = (await getSettings()).testFormat !== "paper";
  if (type === "full")
    return [
      st.listeningTest
        ? { key: "listening", section: "listening", label: "Listening — full test (4 parts)", minutes: computer ? 32 : 40, href: `/listening/test/${st.listeningTest}?mock=${id}`, note: computer ? "The app plays 4 real recordings once, like the exam. No pausing. 2 minutes at the end to check." : "The app plays 4 real recordings once, like the exam. No pausing. 10 minutes at the end to transfer your answers." }
        : { key: "listening", section: "listening", label: "Listening — official test", minutes: 32, href: `/official?section=listening&mock=${id}`, note: "Play an official Listening test, then enter your answers + key here." },
      st.readingTest
        ? { key: "reading", section: "reading", label: "Reading — full test (3 passages)", minutes: 60, href: `/reading/test/${st.readingTest}?mock=${id}`, note: "60 minutes, 40 questions, straight after Listening." }
        : { key: "reading", section: "reading", label: "Reading — official test", minutes: 60, href: `/official?section=reading&mock=${id}`, note: "Do an official Academic Reading test, then enter answers + key." },
      computer
        ? { key: "writing", section: "writing", label: "Writing — Task 1 + Task 2, typed", minutes: 60, href: `/writing/exam?mock=${id}&t1=${st.t1}&t2=${st.t2}&mode=typed`, note: "Type both tasks on the computer-test screen (60 min total, ~20 + 40). Marking happens at the end." }
        : { key: "writing", section: "writing", label: "Writing — Task 1 + Task 2 on paper", minutes: 60, href: `/writing/exam?mock=${id}&t1=${st.t1}&t2=${st.t2}&mode=hand`, note: "Handwrite both tasks (60 min total, ~20 + 40). Photograph the pages; marking happens at the end." },
    ];
  return [
    { key: "reading", section: "reading", label: "Reading — one drill passage", minutes: 20, href: `/reading/${st.passage}?mock=${id}`, note: "One original passage, all question sets, 20 minutes. Drill — not score-predictive." },
    { key: "writing", section: "writing", label: "Writing — Task 2", minutes: 40, href: `/writing/exam?mock=${id}&t2=${st.t2}&mode=${computer ? "typed" : "hand"}`, note: computer ? "40 minutes, typed like the computer test." : "40 minutes, handwritten." },
    { key: "speaking", section: "speaking", label: "Speaking — Part 2 cue card", minutes: 4, href: `/speaking/session?p2=${st.cueCard}&mock=${id}`, note: "1 minute to prepare, up to 2 minutes speaking." },
  ];
}

export async function getMock(id: number) {
  const { db, uid } = await userDb();
  const mock = await db.mock.findFirst({ where: { id, userId: uid } });
  if (!mock) throw new Error("Mock not found");
  const attempts = await db.attempt.findMany({ where: { userId: uid, mockId: id }, orderBy: { createdAt: "desc" } });
  const st = (mock.state ?? {}) as MockState;
  const steps = (await stepsFor(id, mock.type as MockType, st)).map((s) => {
    const a = attempts.find((x) => x.section === s.section);
    return { ...s, attempt: a ?? null, done: !!a, marked: !!a && a.band !== null };
  });
  const allMarked = steps.every((s) => s.marked);
  if (allMarked && mock.status !== "done") {
    const finishedAt = attempts.reduce((m, a) => (a.createdAt > m ? a.createdAt : m), mock.createdAt);
    await db.mock.updateMany({ where: { id, userId: uid }, data: { status: "done", finishedAt } });
    mock.status = "done";
    mock.finishedAt = finishedAt;
  }
  const bands = Object.fromEntries(steps.filter((s) => s.marked).map((s) => [s.section, s.attempt!.band!])) as Partial<Record<Section, number>>;
  // Overall only for a full mock: L, R, W from the mock + your latest Speaking estimate.
  let overall: { band: number; speakingFrom: "latest" } | null = null;
  if (mock.type === "full" && allMarked) {
    const sp = (await latestBands()).bands.speaking?.band;
    if (sp !== undefined) overall = { band: overallBand({ ...(bands as Record<Section, number>), speaking: sp }), speakingFrom: "latest" };
  }
  const mistakes = attempts.length
    ? await db.mistake.findMany({ where: { userId: uid, attemptId: { in: attempts.map((a) => a.id) } } })
    : [];
  return { mock, steps, bands, overall, mistakes, state: st };
}

/** The previous completed mock of the same type (for comparison). */
export async function previousMock(id: number, type: string) {
  const { db, uid } = await userDb();
  const prev = await db.mock.findFirst({ where: { userId: uid, type, status: "done", id: { lt: id } }, orderBy: { createdAt: "desc" } });
  return prev ? await getMock(prev.id) : null;
}

export async function listMocks() {
  const { db, uid } = await userDb();
  const rows = await db.mock.findMany({ where: { userId: uid }, orderBy: { createdAt: "desc" } });
  return Promise.all(rows.map(async (m) => {
    const g = await getMock(m.id);
    return { ...m, bands: g.bands, overall: g.overall, progress: `${g.steps.filter((s) => s.done).length}/${g.steps.length}` };
  }));
}

export async function inProgressMock() {
  const { db, uid } = await userDb();
  return db.mock.findFirst({ where: { userId: uid, status: "in_progress" }, orderBy: { createdAt: "desc" } });
}
