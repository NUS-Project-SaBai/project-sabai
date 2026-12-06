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
  type NewReferral,
  referralPartners,
  users,
  diagnosis,
} from "@/db/schema";
import { eq, desc, asc } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { PG_INTEGER_MAX } from "@/lib/constants/postgres";
import { getPgErrorCode, PG_FOREIGN_KEY_VIOLATION } from "@/db/pgErrors";
import { getPatientWithImageUrl } from "@/server/utils/cloudinary";
import { insertReferral } from "@/server/utils/createReferral";
import { calculateAge } from "@/lib/utils/patient";
import { PEDIATRIC_AGE_THRESHOLD } from "@/lib/constants/patients";
import { REFERRAL_CATEGORIES } from "@/lib/constants/referralCategories";
import {
  updateReferralBoothInput,
  updateReferralPartyInput,
  updateReferralMoneyInput,
} from "@/server/schemas/referrals";
import { referralSummarySchema } from "@/lib/validation/consults";
import { throwNotFound } from "@/server/utils/dbErrors";
import { assertReferralPartnerAssignable } from "@/server/utils/assignments";
import { referralTransitionError } from "@/lib/domain/referral";

const referralStateSchema = z.enum(referralStateEnum.enumValues);

// Set the given fields on one referral; throws NOT_FOUND if it does not exist
async function updateReferralFields(id: number, data: Partial<NewReferral>) {
  const [result] = await db
    .update(referrals)
    .set(data)
    .where(eq(referrals.id, id))
    .returning();

  if (!result) {
    throwNotFound("Referral not found");
  }
  return result;
}

// Referral joined to its consult, visit, patient, the village code of the
// visit the referral was made at (not the patient's latest visit), the partner
// it is referred to, and the bus run it is scheduled on, if any.
const enrichedReferralQuery = () =>
  db
    .select({
      id: referrals.id,
      referredFor: referrals.referredFor,
      referralSummary: referrals.referralSummary,
      referralNotes: referrals.referralNotes,
      referralState: referrals.referralState,
      consultId: referrals.consultId,
      createdAt: referrals.createdAt,
      updatedAt: referrals.updatedAt,
      // Referral booth section
      referredToId: referrals.referredToId,
      // Null when the referral has not been sent anywhere yet.
      referredToName: referralPartners.name,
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
    .leftJoin(referralPartners, eq(referrals.referredToId, referralPartners.id))
    .leftJoin(referralRuns, eq(referrals.referralRunId, referralRuns.id))
    .$dynamic();

/**
 * A referral with what its PDF prints from the consult, doctor, patient,
 * village and partner, grouped by table; undefined if there is no such referral.
 */
async function fetchReferralForPdf(id: number) {
  const [row] = await db
    .select({
      referral: {
        id: referrals.id,
        referredFor: referrals.referredFor,
        referralNotes: referrals.referralNotes,
        createdAt: referrals.createdAt,
        guardiansContacted: referrals.guardiansContacted,
        classOfService: referrals.classOfService,
        descriptionOfService: referrals.descriptionOfService,
        patientSummaryFromScreening: referrals.patientSummaryFromScreening,
        remarksAtBooth: referrals.remarksAtBooth,
      },
      consult: {
        id: consults.id,
        date: consults.date,
        pastMedicalHistory: consults.pastMedicalHistory,
        consultation: consults.consultation,
        treatmentPlan: consults.treatmentPlan,
        remarks: consults.remarks,
      },
      doctor: { name: users.name },
      patient: {
        id: patients.id,
        name: patients.name,
        gender: patients.gender,
        dateOfBirth: patients.dateOfBirth,
        drugAllergy: patients.drugAllergy,
      },
      village: { code: villageCodes.code, name: villageCodes.name },
      // Left join: null when the referral has not been sent anywhere yet.
      partner: { name: referralPartners.name },
    })
    .from(referrals)
    .innerJoin(consults, eq(referrals.consultId, consults.id))
    .innerJoin(users, eq(consults.doctorId, users.id))
    .innerJoin(visits, eq(consults.visitId, visits.id))
    .innerJoin(patients, eq(visits.patientId, patients.id))
    .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
    .leftJoin(referralPartners, eq(referrals.referredToId, referralPartners.id))
    .where(eq(referrals.id, id))
    .limit(1);

  return row;
}

/** The diagnoses recorded on a consult, in the order they were entered. */
function fetchConsultDiagnoses(consultId: number) {
  return db
    .select({ category: diagnosis.category, details: diagnosis.details })
    .from(diagnosis)
    .where(eq(diagnosis.consultId, consultId))
    .orderBy(asc(diagnosis.id));
}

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

  getById: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ input }) => {
      const [result] = await enrichedReferralQuery()
        .where(eq(referrals.id, input.id))
        .limit(1);

      return result ? getPatientWithImageUrl(result) : null;
    }),

  // Everything /api/referrals/[id]/pdf prints for a referral.
  getPdfData: protectedProcedure
    // Bounded to the id column, so an out-of-range id from the PDF URL is a
    // 400 instead of a Postgres error.
    .input(z.object({ id: z.number().int().positive().max(PG_INTEGER_MAX) }))
    .query(async ({ input }) => {
      const row = await fetchReferralForPdf(input.id);
      if (!row) {
        throwNotFound("Referral not found");
      }

      const diagnoses = await fetchConsultDiagnoses(row.consult.id);
      return { ...row, diagnoses };
    }),

  /**
   * patientId -> newest referral id, so the referral search layout can build
   * links without loading the full `list`.
   */
  latestByPatient: protectedProcedure.query(async () => {
    return db
      .selectDistinctOn([visits.patientId], {
        patientId: visits.patientId,
        referralId: referrals.id,
      })
      .from(referrals)
      .innerJoin(consults, eq(referrals.consultId, consults.id))
      .innerJoin(visits, eq(consults.visitId, visits.id))
      .orderBy(visits.patientId, desc(referrals.createdAt), desc(referrals.id));
  }),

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

  // Standalone create for tests and tooling; the app creates referrals as
  // part of a consult.
  create: protectedProcedure
    .input(
      z.object({
        consultId: z.number().int(),
        referredFor: z.enum(REFERRAL_CATEGORIES),
        referralSummary: referralSummarySchema,
        referralNotes: z.string().optional(),
      }),
    )
    .mutation(({ input }) => insertReferral(db, input)),

  updateState: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        referralState: referralStateSchema,
      }),
    )
    .mutation(async ({ input }) => {
      const { id, referralState } = input;

      // Checked against the state it is in now, under a row lock, so two
      // concurrent changes are judged one after the other.
      return db.transaction(async (tx) => {
        const [current] = await tx
          .select({ referralState: referrals.referralState })
          .from(referrals)
          .where(eq(referrals.id, id))
          .for("update")
          .limit(1);

        if (!current) {
          throwNotFound("Referral not found");
        }

        const refusal = referralTransitionError(
          current.referralState,
          referralState,
        );
        if (refusal) {
          throw new TRPCError({ code: "CONFLICT", message: refusal });
        }

        const [result] = await tx
          .update(referrals)
          .set({ referralState })
          .where(eq(referrals.id, id))
          .returning();
        return result;
      });
    }),

  // Updates only the booth fields, so saving the booth section never
  // overwrites other sections that changed since the caller loaded it. The
  // guardians rule is checked against the patient's age on the referral date.
  updateBooth: protectedProcedure
    .input(updateReferralBoothInput)
    .mutation(async ({ input }) => {
      const { id, ...boothData } = input;

      const [referral] = await enrichedReferralQuery()
        .where(eq(referrals.id, id))
        .limit(1);

      if (!referral) {
        throwNotFound("Referral not found");
      }

      const isAdult =
        calculateAge(referral.patientDateOfBirth, referral.createdAt) >=
        PEDIATRIC_AGE_THRESHOLD;

      if (isAdult && boothData.guardiansContacted !== "NotApplicable") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Not applicable as the patient is an adult.",
        });
      }

      if (!isAdult && boothData.guardiansContacted === "NotApplicable") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Guardians contacted cannot be Not Applicable for a minor.",
        });
      }

      // Choosing a partner must pick an active one; a referral already sent
      // to a now-inactive partner still saves while it is unchanged.
      if (
        boothData.referredToId !== null &&
        boothData.referredToId !== referral.referredToId
      ) {
        await assertReferralPartnerAssignable(db, boothData.referredToId);
      }

      return updateReferralFields(id, boothData);
    }),

  // Updates only the party fields, like updateBooth.
  updateParty: protectedProcedure
    .input(updateReferralPartyInput)
    .mutation(({ input }) => {
      const { id, ...partyData } = input;
      return updateReferralFields(id, partyData);
    }),

  // Update only the money fields, so saving the money section can never
  // overwrite other sections that changed since the caller loaded it
  updateMoney: protectedProcedure
    .input(updateReferralMoneyInput)
    .mutation(({ input }) => {
      const { id, ...moneyData } = input;
      return updateReferralFields(id, moneyData);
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
      try {
        return await updateReferralFields(input.id, {
          referralRunId: input.referralRunId,
        });
      } catch (error) {
        if (getPgErrorCode(error) === PG_FOREIGN_KEY_VIOLATION) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Referral run not found",
          });
        }
        throw error;
      }
    }),
});
