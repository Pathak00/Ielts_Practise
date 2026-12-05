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

const W_HAND = { title: "Writing Task 2 — handwritten (timed)", minutes: 40, href: "/writing?task=2" };
const W_T1 = { title: "Writing Task 1 — handwritten (timed)", minutes: 20, href: "/writing?task=1" };
const L_2PARTS = {
  title: "Listening: 2 parts from an official test",
  minutes: 20,
  href: "/listening",
  note: "Use Cambridge/IELTS Ready audio; enter answers here",
};
const S_FULL = { title: "Speaking Parts 1–3 (recorded)", minutes: 25, href: "/speaking" };
const VOCAB = { title: "Vocabulary review queue", minutes: 15, href: "/vocab" };
const R_PASSAGE = { title: "Reading: 1 timed passage (20 min) + review", minutes: 35, href: "/reading" };
const R_TYPE = { title: "Reading: question-type drill", minutes: 25, href: "/reading" };
const REWRITE = { title: "Rewrite from your last Writing feedback", minutes: 20, href: "/writing/history" };
const S_P2 = { title: "Speaking Part 2 cue cards (×3, recorded)", minutes: 20, href: "/speaking?part=2" };
const L_FULL = { title: "Full Listening test (official) + review", minutes: 40, href: "/listening", note: "Official test — score-predictive" };
const R_FULL = { title: "Full Reading test (official, 60 min)", minutes: 60, href: "/official?section=reading", note: "Official test — score-predictive" };
const MISTAKES = { title: "Review mistake log", minutes: 20, href: "/tracker/mistakes" };

function adaptiveDrills(weak: WeakType[]): PlanItem[] {
  return weak
    .filter((w) => w.pct < 70)
    .slice(0, 2)
    .map((w) => ({
      title: `Extra drill: ${READING_TYPE_LABELS[w.qType as ReadingType] ?? w.qType} (${Math.round(w.pct)}%)`,
      minutes: 15,
      href: w.section === "reading" ? `/reading?type=${w.qType}` : "/tracker/mistakes?section=listening",
      note: "Below 70% accuracy — scheduled automatically",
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
      headline = "Diagnostic: find your true starting band with an official familiarisation test.";
      day = [
        { title: "BC IELTS on computer familiarisation test: Listening + Reading", minutes: 60, href: "/official", note: "Enter your raw scores after" },
      ];
      night = [
        { title: "Familiarisation Writing (handwritten, 60 min)", minutes: 60, href: "/writing?task=both", note: "Upload photos for marking" },
        { title: "Speaking mock (Parts 1–3)", minutes: 15, href: "/speaking/mock" },
      ];
      break;
    case "build":
      headline = "Build: weekly rotation with extra reps on your weakest question types.";
      rotation();
      if (wd !== 6) day = [...day, ...extra.slice(0, 1)];
      night = [...night, ...extra.slice(1)];
      break;
    case "mock": {
      headline = "Mock week: full mocks under exam timing, review in between.";
      if (wd === 6) {
        day = [{ title: "FULL MOCK: Listening → Reading → Writing", minutes: 170, href: "/mock", note: "Official L/R + handwritten W" }];
        night = [{ title: "Speaking mock + review the full mock", minutes: 45, href: "/speaking/mock" }];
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
      headline = "Taper: consolidate. No new full tests.";
      day = [MISTAKES, { title: "Task 1 & Task 2 structures (read model answers)", minutes: 30, href: "/writing/structures" }];
      night = [VOCAB, { title: "Speaking Part 2: two cue cards, relaxed", minutes: 20, href: "/speaking?part=2" }];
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
