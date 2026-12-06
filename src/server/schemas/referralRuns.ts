import { z } from "zod";

// A local yyyy-MM-dd day, as submitted by <input type="date">.
const runDate = z.iso.date({ error: "Enter a valid date" });

// A local time: HH:MM as submitted by <input type="time">, or HH:MM:SS as the
// router returns it, so a run read from the API can be saved back unchanged.
const runTime = z.iso.time({ error: "Enter a valid time" });

// Adds a run at each of the default times on this day.
export const createReferralRunDayInput = z.object({
  date: runDate,
});

export const createReferralRunInput = z.object({
  date: runDate,
  time: runTime,
  isAcceptingNewReferrals: z.boolean().default(true),
});

// Every field is sent on save.
export const updateReferralRunInput = z.object({
  id: z.number().int(),
  date: runDate,
  time: runTime,
  isAcceptingNewReferrals: z.boolean(),
});

export type CreateReferralRunDayInput = z.input<
  typeof createReferralRunDayInput
>;
export type CreateReferralRunInput = z.input<typeof createReferralRunInput>;
export type UpdateReferralRunInput = z.input<typeof updateReferralRunInput>;
