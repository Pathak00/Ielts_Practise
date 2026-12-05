import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

export const settings = sqliteTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

/** One row per scored practice attempt in any section. */
export const attempts = sqliteTable("attempts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  section: text("section").notNull(), // listening | reading | writing | speaking
  kind: text("kind").notNull(), // official | drill | mock
  source: text("source"), // e.g. "Cambridge 19 Test 2", content id
  title: text("title"),
  contentId: text("content_id"),
  raw: integer("raw"),
  total: integer("total"),
  band: real("band"),
  approx: integer("approx", { mode: "boolean" }).notNull().default(false),
  estimate: integer("estimate", { mode: "boolean" }).notNull().default(false),
  details: text("details", { mode: "json" }).$type<Record<string, unknown>>(),
  durationSec: integer("duration_sec"),
  mockId: integer("mock_id"),
  createdAt: text("created_at").notNull(),
});

/** Per-question outcome for Listening / Reading (drives accuracy-per-type). */
export const questionResults = sqliteTable("question_results", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  attemptId: integer("attempt_id").notNull(),
  section: text("section").notNull(),
  qType: text("q_type").notNull(),
  qNum: integer("q_num").notNull(),
  correct: integer("correct", { mode: "boolean" }).notNull(),
  myAnswer: text("my_answer"),
  correctAnswer: text("correct_answer"),
  reason: text("reason"),
  createdAt: text("created_at").notNull(),
});

/** Every error from every section. */
export const mistakes = sqliteTable("mistakes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  section: text("section").notNull(),
  qType: text("q_type"),
  myAnswer: text("my_answer"),
  correctAnswer: text("correct_answer"),
  reason: text("reason"),
  note: text("note"),
  source: text("source"),
  attemptId: integer("attempt_id"),
  reviewed: integer("reviewed").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const vocab = sqliteTable("vocab", {
  id: text("id").primaryKey(),
  word: text("word").notNull(),
  meaning: text("meaning").notNull(),
  collocations: text("collocations", { mode: "json" }).$type<string[]>(),
  example: text("example"),
  topic: text("topic"),
  origin: text("origin").notNull().default("bank"), // bank | upgrade
  ef: real("ef").notNull().default(2.5),
  interval: integer("interval").notNull().default(0),
  reps: integer("reps").notNull().default(0),
  due: text("due"), // null = new, not yet introduced
  lastReviewed: text("last_reviewed"),
  createdAt: text("created_at").notNull(),
});

/** Minutes practised, for time stats + streak. */
export const activity = sqliteTable("activity", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(), // YYYY-MM-DD in Asia/Kathmandu
  section: text("section").notNull(),
  minutes: real("minutes").notNull(),
  slot: text("slot"), // day | night
  createdAt: text("created_at").notNull(),
});

export const mocks = sqliteTable("mocks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  type: text("type").notNull(), // full | mini
  status: text("status").notNull(), // in_progress | done
  state: text("state", { mode: "json" }).$type<Record<string, unknown>>(),
  createdAt: text("created_at").notNull(),
  finishedAt: text("finished_at"),
});

/** Which content items were used (avoid repeats). */
export const contentUsage = sqliteTable("content_usage", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  contentId: text("content_id").notNull(),
  kind: text("kind").notNull(),
  usedAt: text("used_at").notNull(),
});

export const DDL = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT, section TEXT NOT NULL, kind TEXT NOT NULL, source TEXT, title TEXT,
  content_id TEXT, raw INTEGER, total INTEGER, band REAL, approx INTEGER NOT NULL DEFAULT 0,
  estimate INTEGER NOT NULL DEFAULT 0, details TEXT, duration_sec INTEGER, mock_id INTEGER, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS question_results (
  id INTEGER PRIMARY KEY AUTOINCREMENT, attempt_id INTEGER NOT NULL, section TEXT NOT NULL, q_type TEXT NOT NULL,
  q_num INTEGER NOT NULL, correct INTEGER NOT NULL, my_answer TEXT, correct_answer TEXT, reason TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mistakes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, section TEXT NOT NULL, q_type TEXT, my_answer TEXT, correct_answer TEXT,
  reason TEXT, note TEXT, source TEXT, attempt_id INTEGER, reviewed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS vocab (
  id TEXT PRIMARY KEY, word TEXT NOT NULL, meaning TEXT NOT NULL, collocations TEXT, example TEXT, topic TEXT,
  origin TEXT NOT NULL DEFAULT 'bank', ef REAL NOT NULL DEFAULT 2.5, interval INTEGER NOT NULL DEFAULT 0,
  reps INTEGER NOT NULL DEFAULT 0, due TEXT, last_reviewed TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, section TEXT NOT NULL, minutes REAL NOT NULL, slot TEXT, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS mocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT NOT NULL, status TEXT NOT NULL, state TEXT, created_at TEXT NOT NULL, finished_at TEXT);
CREATE TABLE IF NOT EXISTS content_usage (
  id INTEGER PRIMARY KEY AUTOINCREMENT, content_id TEXT NOT NULL, kind TEXT NOT NULL, used_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_attempts_section ON attempts(section, created_at);
CREATE INDEX IF NOT EXISTS idx_qr_type ON question_results(section, q_type);
CREATE INDEX IF NOT EXISTS idx_vocab_due ON vocab(due);
`;
