import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { router, protectedProcedure } from "@/server/trpc";
import { referralRuns } from "@/db/schema/referralRuns";
import { DEFAULT_REFERRAL_RUN_TIMES } from "@/lib/constants/referralRunTimes";
import {
  createReferralRunDayInput,
  createReferralRunInput,
  updateReferralRunInput,
} from "@/server/schemas/referralRuns";

const UNIQUE_VIOLATION = "23505";
const FOREIGN_KEY_VIOLATION = "23503";

// Turns the Postgres errors a user can cause into readable tRPC errors.
// Drizzle wraps the driver error, so the code may be on the cause.
function handleReferralRunError(error: unknown): never {
  const dbError = error as { code?: string; cause?: { code?: string } };
  const code = dbError.cause?.code ?? dbError.code;

  if (code === UNIQUE_VIOLATION) {
    throw new TRPCError({
      code: "CONFLICT",
      message: "A run already exists at this date and time.",
    });
  }
  if (code === FOREIGN_KEY_VIOLATION) {
    throw new TRPCError({
      code: "CONFLICT",
      message:
        "This run still has referrals scheduled on it. Deactivate it instead.",
    });
  }
  throw error;
}

function notFound(): never {
  throw new TRPCError({
    code: "NOT_FOUND",
    message: "Referral run not found",
  });
}

export const referralRunsRouter = router({
  // All runs, active and inactive, in the order they leave.
  list: protectedProcedure.query(async () => {
    return await db
      .select()
      .from(referralRuns)
      .orderBy(asc(referralRuns.date), asc(referralRuns.time));
  }),

  // Adds a clinic day: one run at each default time. Times that already have a
  // run on this day are skipped, so re-adding a day only fills in the gaps.
  createDay: protectedProcedure
    .input(createReferralRunDayInput)
    .mutation(async ({ input }) => {
      const created = await db
        .insert(referralRuns)
        .values(
          DEFAULT_REFERRAL_RUN_TIMES.map((time) => ({
            date: input.date,
            time,
          })),
        )
        .onConflictDoNothing({
          target: [referralRuns.date, referralRuns.time],
        })
        .returning();

      if (created.length === 0) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "This day already has all of its runs.",
        });
      }
      return created;
    }),

  // Adds a single run, for a time other than the defaults.
  create: protectedProcedure
    .input(createReferralRunInput)
    .mutation(async ({ input }) => {
      let created;
      try {
        [created] = await db.insert(referralRuns).values(input).returning();
      } catch (error) {
        handleReferralRunError(error);
      }
      return created;
    }),

  update: protectedProcedure
    .input(updateReferralRunInput)
    .mutation(async ({ input }) => {
      const { id, ...data } = input;

      let updated;
      try {
        [updated] = await db
          .update(referralRuns)
          .set(data)
          .where(eq(referralRuns.id, id))
          .returning();
      } catch (error) {
        handleReferralRunError(error);
      }

      if (!updated) {
        notFound();
      }
      return updated;
    }),

  // Blocked while any referral is scheduled on the run.
  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input }) => {
      let deleted;
      try {
        [deleted] = await db
          .delete(referralRuns)
          .where(eq(referralRuns.id, input.id))
          .returning({ id: referralRuns.id });
      } catch (error) {
        handleReferralRunError(error);
      }

      if (!deleted) {
        notFound();
      }
      return deleted;
    }),
});
