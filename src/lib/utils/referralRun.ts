// Referral runs store a plain local date ("2026-12-08") and time ("09:00:00")
// with no timezone. These helpers format them without going through the
// runtime's timezone, so a run always shows the day and time it was saved as.

const RUN_DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12-08" → "Tue 8 Dec 2026". */
export function formatRunDate(date: string) {
  // Built from the parts, since the punctuation between them differs across
  // ICU versions (e.g. "Tue, 8 Dec 2026").
  const parts = RUN_DATE_FORMAT.formatToParts(new Date(`${date}T00:00:00Z`));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value;
  return `${part("weekday")} ${part("day")} ${part("month")} ${part("year")}`;
}

/** "09:00:00" or "09:00" → "9:00 AM"; "13:30:00" → "1:30 PM". */
export function formatRunTime(time: string) {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  const period = hour < 12 ? "AM" : "PM";
  return `${hour % 12 || 12}:${minutes} ${period}`;
}

/** "09:00:00" → "09:00", the value an <input type="time"> takes. */
export function toTimeInputValue(time: string) {
  return time.slice(0, 5);
}

/** The run fields a referral from the referral list carries. */
type SchedulableReferral = {
  referralRunId: number | null;
  runDate: string | null;
  runTime: string | null;
};

export type ReferralRunGroup<T> = {
  runId: number;
  time: string;
  referrals: T[];
};

export type ReferralRunDay<T> = {
  date: string;
  runs: ReferralRunGroup<T>[];
};

/**
 * Groups referrals by the day of their bus run, then by the run itself, both
 * in the order they leave. Each referral is its own entry, so a patient with
 * several referrals shows up once per referral. Referrals keep their input
 * order within a run. Referrals with no run are returned separately.
 */
export function groupReferralsByRun<T extends SchedulableReferral>(
  referrals: T[],
): { days: ReferralRunDay<T>[]; unscheduled: T[] } {
  const runsByDate = new Map<string, Map<number, ReferralRunGroup<T>>>();
  const unscheduled: T[] = [];

  for (const referral of referrals) {
    const { referralRunId, runDate, runTime } = referral;
    if (referralRunId === null || runDate === null || runTime === null) {
      unscheduled.push(referral);
    } else {
      const runs =
        runsByDate.get(runDate) ?? new Map<number, ReferralRunGroup<T>>();
      const run = runs.get(referralRunId) ?? {
        runId: referralRunId,
        time: runTime,
        referrals: [],
      };
      run.referrals.push(referral);
      runs.set(referralRunId, run);
      runsByDate.set(runDate, runs);
    }
  }

  // Zero-padded yyyy-MM-dd and HH:MM:SS strings sort chronologically.
  const days = [...runsByDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, runs]) => ({
      date,
      runs: [...runs.values()].sort(
        (a, b) => a.time.localeCompare(b.time) || a.runId - b.runId,
      ),
    }));

  return { days, unscheduled };
}
