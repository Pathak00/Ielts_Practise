import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { getPrisma, Prisma } from "./db";
import { DATA_DIR, LEGACY_DB_PATH, userDir } from "./db/paths";

// Before accounts existed, everything lived in one SQLite file (data/ielts.db) and data/uploads/.
// The first account created takes that history over. The SQLite file and old uploads are left untouched.

type Row = Record<string, unknown>;

const bool = (v: unknown) => v === 1 || v === true || v === "1";
const str = (v: unknown) => (v === null || v === undefined ? null : String(v));
const num = (v: unknown) => (v === null || v === undefined ? null : Number(v));
const json = (v: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull => {
  if (v === null || v === undefined || v === "") return Prisma.JsonNull;
  if (typeof v !== "string") return v as Prisma.InputJsonValue;
  try {
    return JSON.parse(v);
  } catch {
    return Prisma.JsonNull;
  }
};

export interface ImportReport {
  attempts: number;
  questionResults: number;
  mistakes: number;
  vocab: number;
  activity: number;
  mocks: number;
  coachSessions: number;
  uploads: number;
}

export async function importLegacyData(uid: number, file = LEGACY_DB_PATH): Promise<ImportReport | null> {
  if (!fs.existsSync(file)) return null;
  const src = new Database(file, { readonly: true, fileMustExist: true });
  const has = (t: string) => !!src.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(t);
  const all = (t: string) => (has(t) ? (src.prepare(`SELECT * FROM ${t} ORDER BY rowid`).all() as Row[]) : []);
  const report: ImportReport = { attempts: 0, questionResults: 0, mistakes: 0, vocab: 0, activity: 0, mocks: 0, coachSessions: 0, uploads: 0 };
  const moves: [string, string][] = []; // old upload folder → new upload folder

  try {
    await getPrisma().$transaction(
      async (tx) => {
        // settings, with the exam date the single-user app was using, so the plan does not change
        const settings = new Map(all("settings").map((r) => [String(r.key), String(r.value)]));
        if (!settings.has("examDate")) settings.set("examDate", JSON.stringify("2026-12-29"));
        settings.set("examAsked", "true");
        await tx.setting.createMany({ data: [...settings].map(([key, value]) => ({ userId: uid, key, value })) });

        const mockIds = new Map<number, number>();
        for (const r of all("mocks")) {
          const m = await tx.mock.create({
            data: { userId: uid, type: String(r.type), status: String(r.status), state: json(r.state), createdAt: String(r.created_at), finishedAt: str(r.finished_at) },
          });
          mockIds.set(Number(r.id), m.id);
          report.mocks++;
        }

        const attemptIds = new Map<number, number>();
        for (const r of all("attempts")) {
          const a = await tx.attempt.create({
            data: {
              userId: uid,
              section: String(r.section),
              kind: String(r.kind),
              source: str(r.source),
              title: str(r.title),
              contentId: str(r.content_id),
              raw: num(r.raw),
              total: num(r.total),
              band: num(r.band),
              approx: bool(r.approx),
              estimate: bool(r.estimate),
              durationSec: num(r.duration_sec),
              mockId: r.mock_id ? (mockIds.get(Number(r.mock_id)) ?? null) : null,
              createdAt: String(r.created_at),
            },
          });
          attemptIds.set(Number(r.id), a.id);
          // photos and recordings are stored as "<attemptId>/<file>": point them at the new id
          const raw = typeof r.details === "string" ? r.details : null;
          if (raw) await tx.attempt.update({ where: { id: a.id }, data: { details: json(raw.split(`"${r.id}/`).join(`"${a.id}/`)) } });
          moves.push([String(r.id), String(a.id)]);
          report.attempts++;
        }
        const remap = (v: unknown) => (v === null || v === undefined ? null : (attemptIds.get(Number(v)) ?? null));

        const qr = all("question_results").filter((r) => attemptIds.has(Number(r.attempt_id)));
        await tx.questionResult.createMany({
          data: qr.map((r) => ({
            userId: uid,
            attemptId: remap(r.attempt_id)!,
            section: String(r.section),
            qType: String(r.q_type),
            qNum: Number(r.q_num),
            correct: bool(r.correct),
            myAnswer: str(r.my_answer),
            correctAnswer: str(r.correct_answer),
            reason: str(r.reason),
            createdAt: String(r.created_at),
          })),
        });
        report.questionResults = qr.length;

        const ms = all("mistakes");
        await tx.mistake.createMany({
          data: ms.map((r) => ({
            userId: uid,
            section: String(r.section),
            qType: str(r.q_type),
            myAnswer: str(r.my_answer),
            correctAnswer: str(r.correct_answer),
            reason: str(r.reason),
            note: str(r.note),
            source: str(r.source),
            attemptId: remap(r.attempt_id),
            reviewed: Number(r.reviewed ?? 0),
            createdAt: String(r.created_at),
          })),
        });
        report.mistakes = ms.length;

        const vs = all("vocab");
        await tx.vocabCard.createMany({
          data: vs.map((r) => ({
            userId: uid,
            id: String(r.id),
            word: String(r.word),
            meaning: String(r.meaning),
            collocations: json(r.collocations),
            example: str(r.example),
            topic: str(r.topic),
            origin: String(r.origin ?? "bank"),
            ef: Number(r.ef ?? 2.5),
            interval: Number(r.interval ?? 0),
            reps: Number(r.reps ?? 0),
            due: str(r.due),
            lastReviewed: str(r.last_reviewed),
            createdAt: String(r.created_at),
          })),
        });
        report.vocab = vs.length;

        const act = all("activity");
        await tx.activity.createMany({
          data: act.map((r) => ({ userId: uid, date: String(r.date), section: String(r.section), minutes: Number(r.minutes), slot: str(r.slot), createdAt: String(r.created_at) })),
        });
        report.activity = act.length;

        await tx.contentUsage.createMany({
          data: all("content_usage").map((r) => ({ userId: uid, contentId: String(r.content_id), kind: String(r.kind), usedAt: String(r.used_at) })),
        });

        for (const r of all("coach_sessions")) {
          await tx.coachSession.create({
            data: {
              userId: uid,
              contentId: String(r.content_id),
              task: Number(r.task),
              status: String(r.status),
              attemptId: remap(r.attempt_id),
              state: json(r.state) === Prisma.JsonNull ? {} : (json(r.state) as Prisma.InputJsonValue),
              loggedSec: Number(r.logged_sec ?? 0),
              createdAt: String(r.created_at),
              updatedAt: String(r.updated_at),
            },
          });
          report.coachSessions++;
        }
      },
      { timeout: 120_000 },
    );
  } finally {
    src.close();
  }

  // copy uploads into the user's own folder, renamed to the new attempt ids
  const oldBase = path.join(DATA_DIR, "uploads");
  const newBase = path.join(userDir(uid), "uploads");
  for (const [from, to] of moves) {
    const dir = path.join(oldBase, from);
    if (!fs.existsSync(dir)) continue;
    fs.mkdirSync(newBase, { recursive: true });
    fs.cpSync(dir, path.join(newBase, to), { recursive: true });
    report.uploads++;
  }
  console.log(`Imported the single-user data into account ${uid}:`, report);
  return report;
}
