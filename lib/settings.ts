import "server-only";
import { getDb, schema } from "./db";
import { DEFAULT_CAM_BOOKS } from "./cambridge-plan";

export interface Settings {
  examDate: string;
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
}

export const DEFAULT_SETTINGS: Settings = {
  examDate: "2026-12-29",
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
};

export function getSettings(): Settings {
  const rows = getDb().select().from(schema.settings).all();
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

export function saveSettings(patch: Partial<Settings>): Settings {
  const db = getDb();
  for (const [k, v] of Object.entries(patch)) {
    if (!(k in DEFAULT_SETTINGS)) continue;
    db.insert(schema.settings)
      .values({ key: k, value: JSON.stringify(v) })
      .onConflictDoUpdate({ target: schema.settings.key, set: { value: JSON.stringify(v) } })
      .run();
  }
  return getSettings();
}

export function hasApiKey(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim());
}
