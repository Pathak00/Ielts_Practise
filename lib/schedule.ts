// Today's plan: phase (relative to exam date) × weekday rotation × adaptive extra drills. Pure.
import { daysBetween, weekday, WEEKDAYS } from "./time";
import { READING_TYPE_LABELS, type ReadingType } from "./content-schemas";

export type Phase = "diagnostic" | "build" | "mock" | "taper" | "exam" | "after";

export const PHASE_LABEL: Record<Phase, string> = {
  diagnostic: "Diagnostic",
  build: "Build",
  mock: "Mock week",
  taper: "Taper",
  exam: "Exam day",
  after: "After the exam",
};

/** Default exam 29 Dec → diagnostic 6–7, build 8–18, mock 19–26, taper 27–28. */
export function phaseFor(date: string, examDate: string): Phase {
  const d = daysBetween(date, examDate);
  if (d < 0) return "after";
  if (d === 0) return "exam";
  if (d <= 2) return "taper";
  if (d <= 10) return "mock";
  if (d <= 21) return "build";
  return "diagnostic";
}

export interface PlanItem {
  title: string;
  minutes: number;
  href: string;
  note?: string;
  adaptive?: boolean;
}

export interface DayPlan {
  date: string;
  weekday: string;
  phase: Phase;
  daysLeft: number;
  day: PlanItem[];
  night: PlanItem[];
  headline: string;
}

export interface WeakType {
  section: string;
  qType: string;
  pct: number;
}

const W_HAND = { title: "Writing Task 2: an essay on paper", minutes: 40, href: "/writing/start?task=2", note: "Timed like the real test. Photograph your sheets afterwards to get marked." };
const W_T1 = { title: "Writing Task 1: describe a chart on paper", minutes: 20, href: "/writing/start?task=1", note: "At least 150 words, with a clear overview." };
const L_2PARTS = {
  title: "Listening: 2 parts of an official test",
  minutes: 20,
  href: "/listening",
  note: "Play the official audio, then type your answers here to mark them.",
};
const S_FULL = { title: "Speaking: practice test, Parts 1–3", minutes: 25, href: "/speaking/mock", note: "Answer out loud. The app asks the questions and records you." };
const VOCAB = { title: "Vocabulary: review today's cards", minutes: 15, href: "/vocab" };
const R_PASSAGE = { title: "Reading: one timed passage", minutes: 35, href: "/reading?go=1", note: "20 minutes, then check every answer against the passage." };
const R_TYPE = { title: "Reading: practise one question type", minutes: 25, href: "/reading#types", note: "Pick the type you find hardest." };
const REWRITE = { title: "Writing: rewrite using your last feedback", minutes: 20, href: "/writing/history", note: "Fix the weakest paragraph the marker pointed out." };
const S_P2 = { title: "Speaking Part 2: talk for 2 minutes (3 topics)", minutes: 20, href: "/speaking?part=2", note: "1 minute to prepare, then speak for up to 2 minutes." };
const L_FULL = { title: "Listening: full official test + review", minutes: 40, href: "/listening", note: "Official test, so it predicts your band." };
const R_FULL = { title: "Reading: full official test (60 min)", minutes: 60, href: "/official?section=reading", note: "Official test, so it predicts your band." };
const MISTAKES = { title: "Go over your mistake log", minutes: 20, href: "/tracker/mistakes" };

function adaptiveDrills(weak: WeakType[]): PlanItem[] {
  return weak
    .filter((w) => w.pct < 70)
    .slice(0, 2)
    .map((w) => ({
      title: `Extra practice: ${READING_TYPE_LABELS[w.qType as ReadingType] ?? w.qType} (${Math.round(w.pct)}%)`,
      minutes: 15,
      href: w.section === "reading" ? `/reading?type=${w.qType}` : "/tracker/mistakes?section=listening",
      note: "Added automatically because you score under 70% on this type.",
      adaptive: true,
    }));
}

export function planFor(date: string, examDate: string, weak: WeakType[] = []): DayPlan {
  const phase = phaseFor(date, examDate);
  const wd = weekday(date);
  const daysLeft = daysBetween(date, examDate);
  const extra = adaptiveDrills(weak);
  let day: PlanItem[] = [];
  let night: PlanItem[] = [];
  let headline = "";

  const rotation = () => {
    if (wd === 6) {
      day = [L_FULL];
      night = [R_FULL];
    } else if (wd === 0 || wd === 2 || wd === 4) {
      day = [W_HAND, W_T1];
      night = [L_2PARTS, S_FULL, VOCAB];
    } else {
      day = [R_PASSAGE, R_TYPE];
      night = [REWRITE, L_2PARTS, S_P2];
    }
  };

  switch (phase) {
    case "diagnostic":
      headline = "Find your starting level: take one free official practice test, then a Writing and a Speaking test.";
      day = [
        { title: "Official practice test: Listening + Reading", minutes: 60, href: "/official", note: "Free British Council test online. Enter your answers here afterwards." },
      ];
      night = [
        { title: "Writing test: both tasks on paper", minutes: 60, href: "/writing/start?task=both", note: "Photograph your sheets afterwards to get marked." },
        { title: "Speaking test: Parts 1–3", minutes: 15, href: "/speaking/mock", note: "The app asks the questions and records you." },
      ];
      break;
    case "build":
      headline = "Build your skills: a different focus each day, plus extra practice on your weak spots.";
      rotation();
      if (wd !== 6) day = [...day, ...extra.slice(0, 1)];
      night = [...night, ...extra.slice(1)];
      break;
    case "mock": {
      headline = "Mock week: full practice exams under real timing, with review in between.";
      if (wd === 6) {
        day = [{ title: "FULL MOCK: Listening → Reading → Writing", minutes: 170, href: "/mock", note: "Like the real exam, back to back." }];
        night = [{ title: "Speaking test + review today's mock", minutes: 45, href: "/speaking/mock" }];
      } else if (wd === 3) {
        day = [R_TYPE, ...extra.slice(0, 1)];
        night = [{ title: "Extra full mock (evening)", minutes: 170, href: "/mock", note: "Free evening mock" }];
      } else {
        rotation();
        night = [MISTAKES, ...night.slice(0, 2), ...extra];
      }
      break;
    }
    case "taper":
      headline = "Final days: light review only. No new full tests.";
      day = [MISTAKES, { title: "Read the essay and report structures", minutes: 30, href: "/writing/structures" }];
      night = [VOCAB, { title: "Speaking Part 2: two relaxed topics", minutes: 20, href: "/speaking?part=2" }];
      break;
    case "exam":
      headline = "Exam day. Sleep, eat, arrive early. Good luck!";
      break;
    case "after":
      headline = "The exam date has passed — update it in Settings if you rebooked.";
      break;
  }
  return { date, weekday: WEEKDAYS[wd], phase, daysLeft, day, night, headline };
}
