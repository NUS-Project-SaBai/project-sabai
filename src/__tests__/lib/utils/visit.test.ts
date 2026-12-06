import {
  formatElapsed,
  formatShortVisitDate,
  formatVisitDate,
  formatVisitTime,
  isRecentVisit,
} from "@/lib/utils/visit";

describe("formatVisitDate", () => {
  it("formats a valid date in en-GB locale with month name, day, year, and time", () => {
    const date = new Date(2024, 5, 15, 14, 30); // June 15, 2024 at 14:30 local time
    const result = formatVisitDate(date);
    expect(result).toContain("2024");
    expect(result).toContain("June");
    expect(result).toContain("15");
    expect(result).toContain("14:30");
  });

  it("returns 'Invalid Date' for an invalid date object", () => {
    const result = formatVisitDate(new Date("not-a-date"));
    expect(result).toBe("Invalid Date");
  });

  it("formats midnight as 00:00", () => {
    const date = new Date(2024, 0, 1, 0, 0); // January 1, 2024 at midnight local time
    const result = formatVisitDate(date);
    expect(result).toContain("00:00");
  });
});

describe("formatShortVisitDate", () => {
  const now = new Date(2026, 11, 6, 15, 0);

  it("names today and yesterday with the time", () => {
    expect(formatShortVisitDate(new Date(2026, 11, 6, 9, 5), now)).toBe(
      "Today 09:05",
    );
    expect(formatShortVisitDate(new Date(2026, 11, 5, 23, 40), now)).toBe(
      "Yesterday 23:40",
    );
  });

  it("gives day, month and time this year, and the year before that", () => {
    expect(formatShortVisitDate(new Date(2026, 2, 3, 14, 30), now)).toBe(
      "3 Mar 14:30",
    );
    expect(formatShortVisitDate(new Date(2025, 2, 3, 14, 30), now)).toBe(
      "3 Mar 2025",
    );
  });
});

describe("isRecentVisit", () => {
  const now = new Date(2026, 11, 6, 2, 0);

  it("counts visits from the last 12 hours, across midnight", () => {
    expect(isRecentVisit(new Date(2026, 11, 5, 18, 0), now)).toBe(true);
    expect(isRecentVisit(new Date(2026, 11, 5, 13, 59), now)).toBe(false);
  });

  it("ignores missing and future dates", () => {
    expect(isRecentVisit(null, now)).toBe(false);
    expect(isRecentVisit(new Date(2026, 11, 6, 3, 0), now)).toBe(false);
  });

  it("counts a visit a few minutes ahead of this device's clock", () => {
    // The server's clock is ahead, or the ticking clock has not ticked yet.
    expect(isRecentVisit(new Date(2026, 11, 6, 2, 10), now)).toBe(true);
    expect(isRecentVisit(new Date(2026, 11, 6, 2, 16), now)).toBe(false);
    expect(isRecentVisit(new Date(2026, 11, 6, 2, 10), now.getTime())).toBe(
      true,
    );
  });
});

describe("formatElapsed", () => {
  const now = new Date(2026, 11, 6, 15, 0);

  it("gives minutes under an hour and hours with minutes after", () => {
    expect(formatElapsed(new Date(2026, 11, 6, 14, 35), now)).toBe("25 min");
    expect(formatElapsed(new Date(2026, 11, 6, 13, 0), now)).toBe("2 h");
    expect(formatElapsed(new Date(2026, 11, 6, 12, 50), now)).toBe(
      "2 h 10 min",
    );
  });
});

describe("formatVisitTime", () => {
  it("gives a 24-hour local time", () => {
    expect(formatVisitTime(new Date(2026, 11, 6, 9, 5))).toBe("09:05");
    expect(formatVisitTime(new Date(2026, 11, 6, 17, 30))).toBe("17:30");
  });
});
