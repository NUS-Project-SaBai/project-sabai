import {
  createReferralRunInput,
  updateReferralRunInput,
} from "@/server/schemas/referralRuns";

const message = (result: { error?: { issues: { message: string }[] } }) =>
  result.error?.issues[0].message;

describe("referral run schemas", () => {
  it("accepts a local date and HH:MM time, and defaults to active", () => {
    expect(
      createReferralRunInput.parse({ date: "2026-12-08", time: "09:00" }),
    ).toEqual({
      date: "2026-12-08",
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
      createReferralRunInput.safeParse({ date: "2026-12-08", time: "09:00:00" })
        .success,
    ).toBe(true);
  });

  it("rejects values that are not a time of day", () => {
    for (const time of ["9am", "25:00", "09:60", ""]) {
      expect(
        message(createReferralRunInput.safeParse({ date: "2026-12-08", time })),
      ).toBe("Enter a valid time");
    }
  });

  it("requires every field on update", () => {
    expect(
      updateReferralRunInput.safeParse({
        id: 1,
        date: "2026-12-08",
        time: "13:00",
      }).success,
    ).toBe(false);
  });
});
