import "server-only";
import { userDb } from "./db";
import { DEFAULT_CAM_BOOKS } from "./cambridge-plan";
import { addDaysISO, todayKTM } from "./time";

export interface Settings {
  /** "" = no exam booked yet. */
  examDate: string;
  /** The day the account was created; with no exam date the plan runs PLAN_DAYS from here. */
  planStart: string;
  /** Set once the welcome screen has asked for the exam date (answered or skipped). */
  examAsked: boolean;
  module: "academic" | "general";
  bookingBody: "bc" | "idp";
  targetBand: number;
  daySessionTime: string;
  nightSessionTime: string;
  model: "claude-opus-5-5" | "claude-sonnet-5-5";
  readingMinutesPerPassage: number;
  /** Who marks Writing/Speaking. auto = Claude API if a key is set, else local Ollama if running, else copy-prompt. */
  engine: "auto" | "claude" | "ollama" | "copy";
  ollamaModel: string;
  /** Cambridge IELTS books you own, in the order to work through them (newest first). Empty = no book items in the plan. */
  cambridgeBooks: number[];
  /** How the real exam is taken. computer = typed Writing, answers typed on screen, 2-min Listening check. */
  testFormat: "computer" | "paper";
}

export const DEFAULT_SETTINGS: Settings = {
  examDate: "",
  planStart: "",
  examAsked: false,
  module: "academic",
  bookingBody: "bc",
  targetBand: 7.5,
  daySessionTime: "13:30",
  nightSessionTime: "21:00",
  model: (process.env.IELTS_MODEL as Settings["model"]) || "claude-opus-5-5",
  readingMinutesPerPassage: 20,
  engine: "auto",
  ollamaModel: process.env.OLLAMA_MODEL || "gemma3:4b",
  cambridgeBooks: DEFAULT_CAM_BOOKS,
  testFormat: "computer",
};

export async function getSettings(): Promise<Settings> {
  const { db, uid } = await userDb();
  const rows = await db.setting.findMany({ where: { userId: uid } });
  const out: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    try {
      out[r.key] = JSON.parse(r.value);
    } catch {
      /* ignore bad row */
    }
  }
  return out as unknown as Settings;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const { db, uid } = await userDb();
  const entries = Object.entries(patch).filter(([k]) => k in DEFAULT_SETTINGS);
  await db.$transaction(
    entries.map(([key, v]) =>
      db.setting.upsert({ where: { userId_key: { userId: uid, key } }, create: { userId: uid, key, value: JSON.stringify(v) }, update: { value: JSON.stringify(v) } }),
    ),
  );
  return getSettings();
}

export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim());
}

/** Length of the study plan for someone who has not booked an exam. */
export const PLAN_DAYS = 30;

/** The date the plan counts down to: the exam, or PLAN_DAYS after the account was created. */
export function planTarget(s: Settings): string {
  return s.examDate || addDaysISO(s.planStart || todayKTM(), PLAN_DAYS - 1);
}

/** Writing mode that matches the exam format: typed on computer, handwritten on paper. */
export async function defaultWritingMode(): Promise<"hand" | "typed"> {
  return (await getSettings()).testFormat === "paper" ? "hand" : "typed";
}
