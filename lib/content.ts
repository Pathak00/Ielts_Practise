import "server-only";
import fs from "fs";
import path from "path";
import type { ReadingTestDef, ListeningTestDef, Passage, Task1, Task2, WritingSample, SpeakingP1, CueCard, DictationItem, VocabItem, OfficialSource, ReadingType } from "./content-schemas";

export const CONTENT_DIR = path.join(process.cwd(), "content");

function readJson<T>(rel: string, fallback: T): T {
  const p = path.join(CONTENT_DIR, rel);
  if (!fs.existsSync(p)) return fallback;
  return JSON.parse(fs.readFileSync(p, "utf8")) as T;
}

function readDir<T>(rel: string): T[] {
  const dir = path.join(CONTENT_DIR, rel);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .flatMap((f) => {
      const v = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      return Array.isArray(v) ? v : [v];
    });
}

// Files are re-read on each call so new content shows without a restart (they are small).
export const getTask2 = () => readJson<Task2[]>("writing-task2.json", []);
export const getTask1 = () => readJson<Task1[]>("writing-task1.json", []);
export const getWritingSamples = () => readJson<WritingSample[]>("writing-samples.json", []);
export const getPassages = () => readDir<Passage>("reading");
export const getSpeakingP1 = () => readJson<SpeakingP1[]>("speaking-part1.json", []);
export const getCueCards = () => readJson<CueCard[]>("speaking-cuecards.json", []);
export const getDictation = () => readJson<DictationItem[]>("dictation.json", []);
export const getVocabBank = () => readDir<VocabItem>("vocab");
export const getReadingTests = () => readJson<ReadingTestDef[]>("reading-tests.json", []);
export const getListeningTests = () => readDir<ListeningTestDef>("listening");
export const findListeningTest = (id: string) => getListeningTests().find((t) => t.id === id);
export const getOfficialSources = () => readJson<OfficialSource[]>("official-sources.json", []);

export function findPassage(id: string) {
  return getPassages().find((p) => p.id === id);
}

export function passagesForType(type: ReadingType) {
  return getPassages().filter((p) => p.questionSets.some((s) => s.type === type));
}

export function countByType(): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of getPassages()) for (const s of p.questionSets) out[s.type] = (out[s.type] ?? 0) + 1;
  return out;
}
