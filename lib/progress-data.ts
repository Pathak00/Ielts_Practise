import "server-only";
import { accuracyByType, attemptsList } from "./data";
import { speakingCriteria, writingCriteria } from "./tracker";
import { typeLabel } from "./official";
import { READING_TYPE_LABELS } from "./content-schemas";
import { getSettings, PLAN_DAYS, type Settings } from "./settings";
import { planProgress, summarise, weakSpots, type ProgressSummary } from "./progress";
import { todayKTM } from "./time";

/** The signed-in user's progress summary (Today page and My progress). */
export async function loadProgressSummary(settings?: Settings): Promise<ProgressSummary> {
  const s = settings ?? (await getSettings());
  const all = await attemptsList(undefined, 2000);
  const firstStudyDay = all.length ? all[all.length - 1].createdAt.slice(0, 10) : null;
  const summary = summarise(all, s.targetBand, planProgress({ today: todayKTM(), examDate: s.examDate, planStart: s.planStart, firstStudyDay, planDays: PLAN_DAYS }));
  const [accuracy, w1, w2, speaking] = await Promise.all([accuracyByType(), writingCriteria(1), writingCriteria(2), speakingCriteria()]);
  const writing = [...w1, ...w2].sort((a, b) => a.date.localeCompare(b.date));
  summary.weak = weakSpots({ accuracy, writing, speaking, target: s.targetBand, typeLabel: (sec, q) => typeLabel(sec, q, READING_TYPE_LABELS) });
  return summary;
}
