import { z } from "zod";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import {
  referrals,
  consults,
  visits,
  patients,
  villageCodes,
  referralRuns,
  referralStateEnum,
} from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { getPatientWithImageUrl } from "@/server/utils/cloudinary";
import {
  updateReferralBoothInput,
  updateReferralPartyInput,
  updateReferralMoneyInput,
} from "@/server/schemas/referrals";

const referralStateSchema = z.enum(referralStateEnum.enumValues);

const FOREIGN_KEY_VIOLATION = "23503";

// Referral joined to its consult, visit, patient, the village code of the
// visit the referral was made at (not the patient's latest visit), and the bus
// run it is scheduled on, if any.
const enrichedReferralQuery = () =>
  db
    .select({
      id: referrals.id,
      referredFor: referrals.referredFor,
      referralNotes: referrals.referralNotes,
      referralState: referrals.referralState,
      consultId: referrals.consultId,
      createdAt: referrals.createdAt,
      updatedAt: referrals.updatedAt,
      // Referral booth section
      referredToId: referrals.referredToId,
      memberInChargeId: referrals.memberInChargeId,
      guardiansContacted: referrals.guardiansContacted,
      classOfService: referrals.classOfService,
      descriptionOfService: referrals.descriptionOfService,
      patientSummaryFromScreening: referrals.patientSummaryFromScreening,
      remarksAtBooth: referrals.remarksAtBooth,
      // Referral party section
      memberOnRunId: referrals.memberOnRunId,
      presentAtReferralParty: referrals.presentAtReferralParty,
      referralOutcome: referrals.referralOutcome,
      followUp: referrals.followUp,
      doctorsUpdated: referrals.doctorsUpdated,
      // Money section
      amountPaidUsd: referrals.amountPaidUsd,
      amountPaidRiels: referrals.amountPaidRiels,
      memberWhoPaidId: referrals.memberWhoPaidId,
      consultDate: consults.date,
      doctorId: consults.doctorId,
      patientId: patients.id,
      patientName: patients.name,
      patientDateOfBirth: patients.dateOfBirth,
      patientContactNo: patients.contactNo,
      patientHasPoorCard: patients.hasPoorCard,
      patientHasBS2Card: patients.hasBS2Card,
      patientHasSabaiCard: patients.hasSabaiCard,
      patientImagePublicId: patients.patientImagePublicId,
      villageCodeId: visits.villageCodeId,
      villageCode: villageCodes.code,
      villageColorHex: villageCodes.colorHex,
      referralRunId: referrals.referralRunId,
      runDate: referralRuns.date,
      runTime: referralRuns.time,
    })
    .from(referrals)
    .innerJoin(consults, eq(referrals.consultId, consults.id))
    .innerJoin(visits, eq(consults.visitId, visits.id))
    .innerJoin(patients, eq(visits.patientId, patients.id))
    .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
    .leftJoin(referralRuns, eq(referrals.referralRunId, referralRuns.id))
    .$dynamic();

export const referralRouter = router({
  // List all referrals enriched with patient, village, and consult details, newest first
  list: protectedProcedure.query(async () => {
    // id breaks ties between referrals created at the same timestamp.
    const result = await enrichedReferralQuery().orderBy(
      desc(referrals.createdAt),
      desc(referrals.id),
    );

    return result.map(getPatientWithImageUrl);
  }),

  // Get a single referral by ID with full enrichment
  getById: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ input }) => {
      const [result] = await enrichedReferralQuery()
        .where(eq(referrals.id, input.id))
        .limit(1);

      return result ? getPatientWithImageUrl(result) : null;
    }),

  // Get all referrals for a consult
  getByConsultId: protectedProcedure
    .input(z.object({ consultId: z.number().int() }))
    .query(async ({ input }) => {
      const result = await db
        .select()
        .from(referrals)
        .where(eq(referrals.consultId, input.consultId))
        .orderBy(desc(referrals.createdAt));

      return result;
    }),

  // Create a referral — called by the Frontend after POST /consults/
  create: protectedProcedure
    .input(
      z.object({
        consultId: z.number().int(),
        referredFor: z.string().min(1),
        referralNotes: z.string().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const [newReferral] = await db
        .insert(referrals)
        .values({
          consultId: input.consultId,
          referredFor: input.referredFor,
          referralNotes: input.referralNotes ?? null,
          referralState: "New",
        })
        .returning();

      return newReferral;
    }),

  // Update referral state and outcome
  updateState: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        referralState: referralStateSchema,
        referralOutcome: z.string().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;
      const [result] = await db
        .update(referrals)
        .set(updateData)
        .where(eq(referrals.id, id))
        .returning();

      if (!result) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Referral not found",
        });
      }
      return result;
    }),

  // Update only the referral booth fields, so saving the booth section can
  // never overwrite other sections that changed since the caller loaded it
  updateBooth: protectedProcedure
    .input(updateReferralBoothInput)
    .mutation(async ({ input }) => {
      const { id, ...boothData } = input;
      const [result] = await db
        .update(referrals)
        .set(boothData)
        .where(eq(referrals.id, id))
        .returning();

      if (!result) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Referral not found",
        });
      }
      return result;
    }),

  // Update only the referral party fields, so saving the party section can
  // never overwrite other sections that changed since the caller loaded it
  updateParty: protectedProcedure
    .input(updateReferralPartyInput)
    .mutation(async ({ input }) => {
      const { id, ...partyData } = input;
      const [result] = await db
        .update(referrals)
        .set(partyData)
        .where(eq(referrals.id, id))
        .returning();

      if (!result) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Referral not found",
        });
      }
      return result;
    }),

  // Update only the money fields, so saving the money section can never
  // overwrite other sections that changed since the caller loaded it
  updateMoney: protectedProcedure
    .input(updateReferralMoneyInput)
    .mutation(async ({ input }) => {
      const { id, ...moneyData } = input;
      const [result] = await db
        .update(referrals)
        .set(moneyData)
        .where(eq(referrals.id, id))
        .returning();

      if (!result) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Referral not found",
        });
      }
      return result;
    }),

  // Schedule a referral on a bus run, or unschedule it with null. Only the run
  // changes, so this never overwrites other fields edited since the caller
  // loaded the referral
  updateRun: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        referralRunId: z.number().int().nullable(),
      }),
    )
    .mutation(async ({ input }) => {
      let result;
      try {
        [result] = await db
          .update(referrals)
          .set({ referralRunId: input.referralRunId })
          .where(eq(referrals.id, input.id))
          .returning();
      } catch (error) {
        // Drizzle wraps the driver error, so the code may be on the cause.
        const dbError = error as { code?: string; cause?: { code?: string } };
        if ((dbError.cause?.code ?? dbError.code) === FOREIGN_KEY_VIOLATION) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Referral run not found",
          });
        }
        throw error;
      }

      if (!result) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Referral not found",
        });
      }
      return result;
    }),
});
