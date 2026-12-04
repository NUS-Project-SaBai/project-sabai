import { z } from "zod";

// A local yyyy-MM-dd day, as submitted by <input type="date">.
const runDate = z.iso.date({ error: "Enter a valid date" });

// A local HH:MM time, as submitted by <input type="time">.
const runTime = z.iso.time({ precision: -1, error: "Enter a valid time" });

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
