import { getSettings, PLAN_DAYS } from "@/lib/settings";
import { todayKTM } from "@/lib/time";
import { setExamDate } from "../login/actions";

export const dynamic = "force-dynamic";

/** Shown once after sign-up (and on the dashboard until answered): the exam date, or "not booked yet". */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, s] = await Promise.all([searchParams, getSettings()]);
  return (
    <div className="mx-auto mt-10 max-w-md space-y-6">
      <header className="space-y-1">
        <div className="eyebrow">Welcome</div>
        <h1 className="h1">When is your IELTS exam?</h1>
        <p className="muted">
          With a date, your daily plan counts down to it. Not booked yet? Skip this: you get a {PLAN_DAYS}-day plan starting today, and you can add the date later in Settings.
        </p>
      </header>
      <form action={setExamDate} className="card space-y-4">
        <div>
          <label className="label" htmlFor="examDate">Exam date</label>
          <input id="examDate" name="examDate" type="date" min={todayKTM()} defaultValue={s.examDate} className="input" />
          {error && <p role="alert" className="mt-1 text-sm text-red-700">Choose a date from today onwards, or skip.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="submit" className="btn-primary">Save and start</button>
          <button type="submit" name="skip" value="1" formNoValidate className="btn-secondary">I haven&apos;t booked an exam yet</button>
        </div>
      </form>
    </div>
  );
}
