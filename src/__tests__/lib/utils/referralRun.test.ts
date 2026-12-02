import {
  formatRunDate,
  formatRunTime,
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
