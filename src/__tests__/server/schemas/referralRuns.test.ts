import {
  createReferralRunInput,
  updateReferralRunInput,
} from "@/server/schemas/referralRuns";

const message = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0].message;

/** Local YYYY-MM-DD for today + N days so past-date validation stays green. */
function futureLocalDate(daysAhead = 1): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + daysAhead);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

describe("referral run schemas", () => {
  const futureDate = futureLocalDate(1);

  it("accepts a local date and HH:MM time, and defaults to active", () => {
    expect(
      createReferralRunInput.parse({ date: futureDate, time: "09:00" }),
    ).toEqual({
      date: futureDate,
      time: "09:00",
      isAcceptingNewReferrals: true,
    });
  });

  it("rejects dates that do not exist", () => {
    expect(
      message(
        createReferralRunInput.safeParse({ date: "2026-02-30", time: "09:00" }),
      ),
    ).toBe("Enter a valid date");
  });

  it("accepts HH:MM:SS, the format the router returns", () => {
    expect(
      createReferralRunInput.safeParse({ date: futureDate, time: "09:00:00" })
        .success,
    ).toBe(true);
  });

  it("rejects values that are not a time of day", () => {
    for (const time of ["9am", "25:00", "09:60", ""]) {
      expect(
        message(createReferralRunInput.safeParse({ date: futureDate, time })),
      ).toBe("Enter a valid time");
    }
  });

  it("requires every field on update", () => {
    expect(
      updateReferralRunInput.safeParse({
        id: 1,
        date: futureDate,
        time: "13:00",
      }).success,
    ).toBe(false);
  });
});
