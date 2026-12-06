// @vitest-environment node
//
// Integration tests for the referral runs tRPC router. These run against the
// Postgres instance configured in .env so the unique and FK constraints are
// exercised for real.
// Prereqs: `supabase start` (or `pnpm seed:db`) so migrations are applied, and
// at least one login linked to public.users (`pnpm seed:users`).
//
// Runs in the node environment (not jsdom) because src/lib/envVariables.ts
// switches on `typeof window` and only exposes DATABASE_URL server-side.
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { randomUUID } from "node:crypto";
import { eq, gte, or } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { db } from "@/db/drizzle";
import type { Context } from "@/server/context";
import {
  referrals,
  referralRuns,
  consults,
  visits,
  patients,
  villageCodes,
} from "@/db/schema";
import { getLinkedTestUser } from "./testUsers";

// Far-future dates, so tests never touch runs created by hand in local dev.
// Every run on or after FIRST_TEST_DATE is deleted after each test.
const FIRST_TEST_DATE = "2099-01-01";
const DAY = "2099-01-05";
const OTHER_DAY = "2099-01-06";
// A day long gone, for runs that have already left. Only inserted directly,
// since the router refuses to create one, and deleted after each test.
const PAST_DAY = "2000-01-05";

const SEED_PATIENT = {
  name: "Referral Runs Test Patient",
  gender: "female",
  drugAllergy: "NKDA",
  dateOfBirth: new Date("1990-01-01"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "test/placeholder",
} as const;

const VILLAGE_CODE = {
  code: "SATRR",
  name: "SATRR Village",
  colorHex: "#8E44AD",
};

// protectedProcedure reads only ctx.user and looks up ctx.appUser itself, so a
// minimal context is enough, but authUserId must be linked to a public.users
// row (see getLinkedTestUser) or the call fails with FORBIDDEN.
function callerFor(authUserId: string) {
  return appRouter.createCaller({
    user: { id: authUserId },
  } as unknown as Context);
}

const unauthenticatedCaller = appRouter.createCaller({
  user: null,
} as unknown as Context);

describe("referralRunsRouter (integration)", () => {
  let userId: string;
  let villageCodeId: number;
  let patientId: number;
  let visitId: number;
  let consultId: number;
  let caller: ReturnType<typeof callerFor>;

  beforeAll(async () => {
    let authUserId: string;
    ({ userId, authUserId } = await getLinkedTestUser());

    // Consult chain, so a referral can be scheduled on a run in the delete test.
    [{ id: villageCodeId }] = await db
      .insert(villageCodes)
      .values(VILLAGE_CODE)
      .returning({ id: villageCodes.id });

    [{ id: patientId }] = await db
      .insert(patients)
      .values(SEED_PATIENT)
      .returning({ id: patients.id });

    [{ id: visitId }] = await db
      .insert(visits)
      .values({ patientId, villageCodeId })
      .returning({ id: visits.id });

    [{ id: consultId }] = await db
      .insert(consults)
      .values({ doctorId: userId, visitId })
      .returning({ id: consults.id });

    caller = callerFor(authUserId);
  });

  // Referrals first: they reference runs.
  afterEach(async () => {
    await db.delete(referrals).where(eq(referrals.consultId, consultId));
    await db
      .delete(referralRuns)
      .where(
        or(
          gte(referralRuns.date, FIRST_TEST_DATE),
          eq(referralRuns.date, PAST_DAY),
        ),
      );
  });

  // Tear down the seed chain in FK-dependency order.
  afterAll(async () => {
    await db.delete(consults).where(eq(consults.id, consultId));
    await db.delete(visits).where(eq(visits.id, visitId));
    await db.delete(patients).where(eq(patients.id, patientId));
    await db.delete(villageCodes).where(eq(villageCodes.id, villageCodeId));
  });

  const testRuns = async () =>
    (await caller.referralRunsRouter.list()).filter(
      (run) => run.date >= FIRST_TEST_DATE,
    );

  describe("createDay()", () => {
    it("creates an active run at 9am and 1pm on the day", async () => {
      const created = await caller.referralRunsRouter.createDay({ date: DAY });

      expect(
        created.map(({ date, time, isAcceptingNewReferrals }) => ({
          date,
          time,
          isAcceptingNewReferrals,
        })),
      ).toEqual([
        { date: DAY, time: "09:00:00", isAcceptingNewReferrals: true },
        { date: DAY, time: "13:00:00", isAcceptingNewReferrals: true },
      ]);
    });

    it("only fills in the times the day is missing", async () => {
      await caller.referralRunsRouter.create({ date: DAY, time: "09:00" });

      const created = await caller.referralRunsRouter.createDay({ date: DAY });

      expect(created.map((run) => run.time)).toEqual(["13:00:00"]);
      expect(await testRuns()).toHaveLength(2);
    });

    it("rejects a day in the past", async () => {
      await expect(
        caller.referralRunsRouter.createDay({ date: PAST_DAY }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: expect.stringContaining("Run date cannot be in the past"),
      });
    });

    it("rejects a day that already has all of its runs", async () => {
      await caller.referralRunsRouter.createDay({ date: DAY });

      await expect(
        caller.referralRunsRouter.createDay({ date: DAY }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("create()", () => {
    it("rejects a run in the past", async () => {
      await expect(
        caller.referralRunsRouter.create({ date: PAST_DAY, time: "09:00" }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("rejects a second run at the same date and time", async () => {
      await caller.referralRunsRouter.create({ date: DAY, time: "10:30" });

      await expect(
        caller.referralRunsRouter.create({ date: DAY, time: "10:30" }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "A run already exists at this date and time.",
      });
    });
  });

  describe("list()", () => {
    it("returns active and inactive runs ordered by date, then time", async () => {
      await caller.referralRunsRouter.create({
        date: OTHER_DAY,
        time: "09:00",
      });
      await caller.referralRunsRouter.create({
        date: DAY,
        time: "13:00",
        isAcceptingNewReferrals: false,
      });
      await caller.referralRunsRouter.create({ date: DAY, time: "09:00" });

      const runs = await testRuns();

      expect(runs.map(({ date, time }) => `${date} ${time}`)).toEqual([
        `${DAY} 09:00:00`,
        `${DAY} 13:00:00`,
        `${OTHER_DAY} 09:00:00`,
      ]);
      expect(runs[1].isAcceptingNewReferrals).toBe(false);
    });

    it("rejects unauthenticated callers", async () => {
      await expect(
        unauthenticatedCaller.referralRunsRouter.list(),
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    });

    it("rejects logins that are not linked to a user", async () => {
      await expect(
        callerFor(randomUUID()).referralRunsRouter.list(),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });
  });

  describe("update()", () => {
    it("moves and deactivates a run", async () => {
      const run = await caller.referralRunsRouter.create({
        date: DAY,
        time: "09:00",
      });

      const updated = await caller.referralRunsRouter.update({
        id: run.id,
        date: OTHER_DAY,
        time: "09:30",
        isAcceptingNewReferrals: false,
      });

      expect(updated).toMatchObject({
        id: run.id,
        date: OTHER_DAY,
        time: "09:30:00",
        isAcceptingNewReferrals: false,
      });
    });

    it("saves a run read from list() back unchanged", async () => {
      await caller.referralRunsRouter.create({ date: DAY, time: "09:00" });
      const [run] = await testRuns();

      const updated = await caller.referralRunsRouter.update({
        id: run.id,
        date: run.date,
        time: run.time,
        isAcceptingNewReferrals: false,
      });

      expect(updated).toMatchObject({
        time: "09:00:00",
        isAcceptingNewReferrals: false,
      });
    });

    it("rejects moving a run onto a past day", async () => {
      const run = await caller.referralRunsRouter.create({
        date: DAY,
        time: "09:00",
      });

      await expect(
        caller.referralRunsRouter.update({
          id: run.id,
          date: PAST_DAY,
          time: "09:00",
          isAcceptingNewReferrals: true,
        }),
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "Run date cannot be in the past",
      });
    });

    it("still edits a run that has already left, keeping its date", async () => {
      const [run] = await db
        .insert(referralRuns)
        .values({ date: PAST_DAY, time: "09:00" })
        .returning();

      const updated = await caller.referralRunsRouter.update({
        id: run.id,
        date: PAST_DAY,
        time: "09:00",
        isAcceptingNewReferrals: false,
      });

      expect(updated).toMatchObject({
        date: PAST_DAY,
        isAcceptingNewReferrals: false,
      });
    });

    it("rejects moving a run onto a slot that is taken", async () => {
      await caller.referralRunsRouter.createDay({ date: DAY });
      const [morning] = await testRuns();

      await expect(
        caller.referralRunsRouter.update({
          id: morning.id,
          date: DAY,
          time: "13:00",
          isAcceptingNewReferrals: true,
        }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("throws NOT_FOUND for a missing run", async () => {
      await expect(
        caller.referralRunsRouter.update({
          id: -1,
          date: DAY,
          time: "09:00",
          isAcceptingNewReferrals: true,
        }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("delete()", () => {
    it("deletes a run with no referrals", async () => {
      const run = await caller.referralRunsRouter.create({
        date: DAY,
        time: "09:00",
      });

      await caller.referralRunsRouter.delete({ id: run.id });

      expect(await testRuns()).toEqual([]);
    });

    it("refuses to delete a run that has referrals scheduled on it", async () => {
      const run = await caller.referralRunsRouter.create({
        date: DAY,
        time: "09:00",
      });
      await db.insert(referrals).values({
        consultId,
        referredFor: "Cardiology",
        referralRunId: run.id,
      });

      await expect(
        caller.referralRunsRouter.delete({ id: run.id }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message:
          "This run still has referrals scheduled on it. Deactivate it instead.",
      });
      expect(await testRuns()).toHaveLength(1);
    });

    it("throws NOT_FOUND for a missing run", async () => {
      await expect(
        caller.referralRunsRouter.delete({ id: -1 }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
