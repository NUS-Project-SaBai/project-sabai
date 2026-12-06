import { z } from "zod";
import { isPastDate } from "@/lib/utils/date";

// A local yyyy-MM-dd day, as submitted by <input type="date">.
const runDate = z.iso.date({ error: "Enter a valid date" });

export const PAST_RUN_DATE_MESSAGE = "Run date cannot be in the past";

// A run's date may stay in the past, so a run that has already left can still
// be edited (e.g. deactivated), but no run can be added on or moved to a past
// day. savedDate is the run's current date; leave it out for a new run.
export function isAllowedRunDate(date: string, savedDate?: string) {
  return date === savedDate || !isPastDate(date);
}

const newRunDate = runDate.refine(
  (date) => isAllowedRunDate(date),
  PAST_RUN_DATE_MESSAGE,
);

// A local time: HH:MM as submitted by <input type="time">, or HH:MM:SS as the
// router returns it, so a run read from the API can be saved back unchanged.
const runTime = z.iso.time({ error: "Enter a valid time" });

// Adds a run at each of the default times on this day.
export const createReferralRunDayInput = z.object({
  date: newRunDate,
});

export const createReferralRunInput = z.object({
  date: newRunDate,
  time: runTime,
  isAcceptingNewReferrals: z.boolean().default(true),
});

// Every field is sent on save. The router checks the date against the saved
// one, since only it can see what that is.
export const updateReferralRunInput = z.object({
  id: z.number().int(),
  date: runDate,
  time: runTime,
  isAcceptingNewReferrals: z.boolean(),
});

// The edit form's schema, which knows the run's saved date.
export const updateReferralRunFormInput = (savedDate: string) =>
  updateReferralRunInput.refine(
    ({ date }) => isAllowedRunDate(date, savedDate),
    { message: PAST_RUN_DATE_MESSAGE, path: ["date"] },
  );

export type CreateReferralRunDayInput = z.input<
  typeof createReferralRunDayInput
>;
export type CreateReferralRunInput = z.input<typeof createReferralRunInput>;
export type UpdateReferralRunInput = z.input<typeof updateReferralRunInput>;
