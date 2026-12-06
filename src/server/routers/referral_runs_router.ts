import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import {
  getPgErrorCode,
  PG_FOREIGN_KEY_VIOLATION,
  PG_UNIQUE_VIOLATION,
} from "@/db/pgErrors";
import { router, protectedProcedure } from "@/server/trpc";
import { referralRuns } from "@/db/schema/referralRuns";
import { DEFAULT_REFERRAL_RUN_TIMES } from "@/lib/constants/referralRunTimes";
import {
  createReferralRunDayInput,
  createReferralRunInput,
  isAllowedRunDate,
  PAST_RUN_DATE_MESSAGE,
  updateReferralRunInput,
} from "@/server/schemas/referralRuns";

class ReferralRunDatabaseError extends TRPCError {
  constructor(error: unknown) {
    const code = getPgErrorCode(error);
    const options =
      code === PG_UNIQUE_VIOLATION
        ? {
            code: "CONFLICT" as const,
            message: "A run already exists at this date and time.",
          }
        : code === PG_FOREIGN_KEY_VIOLATION
          ? {
              code: "CONFLICT" as const,
              message:
                "This run still has referrals scheduled on it. Deactivate it instead.",
            }
          : undefined;

    if (!options) {
      throw error;
    }

    super(options);
  }
}

class ReferralRunNotFoundError extends TRPCError {
  constructor() {
    super({ code: "NOT_FOUND", message: "Referral run not found" });
  }
}

function notFound(): never {
  throw new ReferralRunNotFoundError();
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
        throw new ReferralRunDatabaseError(error);
      }
      return created;
    }),

  update: protectedProcedure
    .input(updateReferralRunInput)
    .mutation(async ({ input }) => {
      const { id, ...data } = input;

      const [saved] = await db
        .select({ date: referralRuns.date })
        .from(referralRuns)
        .where(eq(referralRuns.id, id));
      if (!saved) {
        notFound();
      }
      if (!isAllowedRunDate(data.date, saved.date)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: PAST_RUN_DATE_MESSAGE,
        });
      }

      let updated;
      try {
        [updated] = await db
          .update(referralRuns)
          .set(data)
          .where(eq(referralRuns.id, id))
          .returning();
      } catch (error) {
        throw new ReferralRunDatabaseError(error);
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
        throw new ReferralRunDatabaseError(error);
      }

      if (!deleted) {
        notFound();
      }
      return deleted;
    }),
});
