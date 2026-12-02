import {
  formatRunDate,
  formatRunTime,
  groupReferralsByRun,
  toTimeInputValue,
} from "@/lib/utils/referralRun";

describe("formatRunDate", () => {
  it("formats the saved day with its weekday", () => {
    expect(formatRunDate("2026-12-08")).toBe("Tue 8 Dec 2026");
  });

  it("keeps the saved day whatever the runtime timezone", () => {
    // Midnight UTC is still the previous day in negative-offset timezones;
    // formatting must not shift to it.
    expect(formatRunDate("2026-01-01")).toBe("Thu 1 Jan 2026");
  });
});

describe("formatRunTime", () => {
  it.each([
    ["09:00:00", "9:00 AM"],
    ["13:00:00", "1:00 PM"],
    ["13:30", "1:30 PM"],
    ["00:15:00", "12:15 AM"],
    ["12:00:00", "12:00 PM"],
  ])("formats %s as %s", (time, expected) => {
    expect(formatRunTime(time)).toBe(expected);
  });
});

describe("toTimeInputValue", () => {
  it("drops the seconds Postgres returns", () => {
    expect(toTimeInputValue("09:00:00")).toBe("09:00");
  });
});

describe("groupReferralsByRun", () => {
  const referral = (
    id: number,
    run: [runId: number, date: string, time: string] | null,
  ) => ({
    id,
    referralRunId: run?.[0] ?? null,
    runDate: run?.[1] ?? null,
    runTime: run?.[2] ?? null,
  });

  const ids = (referrals: { id: number }[]) => referrals.map((r) => r.id);

  it("groups by day, then by run, both in the order they leave", () => {
    const { days, unscheduled } = groupReferralsByRun([
      referral(1, [4, "2026-12-09", "09:00:00"]),
      referral(2, [2, "2026-12-08", "13:00:00"]),
      referral(3, [1, "2026-12-08", "09:00:00"]),
      referral(4, [2, "2026-12-08", "13:00:00"]),
    ]);

    expect(
      days.map((day) => ({
        date: day.date,
        runs: day.runs.map((run) => ({
          time: run.time,
          ids: ids(run.referrals),
        })),
      })),
    ).toEqual([
      {
        date: "2026-12-08",
        runs: [
          { time: "09:00:00", ids: [3] },
          { time: "13:00:00", ids: [2, 4] },
        ],
      },
      { date: "2026-12-09", runs: [{ time: "09:00:00", ids: [1] }] },
    ]);
    expect(unscheduled).toEqual([]);
  });

  it("lists a patient once per referral, so each trip out is counted", () => {
    // The same patient referred twice, to go out on two different runs.
    const { days } = groupReferralsByRun([
      { ...referral(1, [1, "2026-12-08", "09:00:00"]), patientId: 7 },
      { ...referral(2, [2, "2026-12-09", "13:00:00"]), patientId: 7 },
    ]);

    expect(days.flatMap((day) => day.runs.flatMap((r) => r.referrals))).toEqual(
      [
        expect.objectContaining({ id: 1, patientId: 7 }),
        expect.objectContaining({ id: 2, patientId: 7 }),
      ],
    );
  });

  it("returns referrals with no run separately, in their input order", () => {
    const { days, unscheduled } = groupReferralsByRun([
      referral(1, null),
      referral(2, [1, "2026-12-08", "09:00:00"]),
      referral(3, null),
    ]);

    expect(ids(unscheduled)).toEqual([1, 3]);
    expect(days).toHaveLength(1);
  });
});
