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
  dental,
} from "@/db/schema";
import { and, eq, ne, desc, asc, sql } from "drizzle-orm";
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
      dentalId: referrals.dentalId,
      recommendedFacility: dental.recommendedFacility,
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
      consultDate:
        sql<Date>`coalesce(${consults.date}, ${visits.date})`.mapWith(
          visits.date,
        ),
      doctorId: consults.doctorId,
      patientId: patients.id,
      patientName: patients.name,
      patientGender: patients.gender,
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
    .leftJoin(consults, eq(referrals.consultId, consults.id))
    .leftJoin(dental, eq(referrals.dentalId, dental.id))
    .innerJoin(
      visits,
      eq(visits.id, sql`coalesce(${consults.visitId}, ${dental.visitId})`),
    )
    .innerJoin(patients, eq(visits.patientId, patients.id))
    .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
    .leftJoin(referralPartners, eq(referrals.referredToId, referralPartners.id))
    .leftJoin(referralRuns, eq(referrals.referralRunId, referralRuns.id))
    .$dynamic();

/**
 * One referral with what the PDF prints from its consult (and that consult's
 * doctor), patient, village and partner, grouped by table, or undefined if
 * there is no such referral.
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
  list: protectedProcedure.query(async () => {
    const rows = await enrichedReferralQuery().orderBy(
      desc(referrals.createdAt),
      desc(referrals.id),
    );
    return rows.map((row) => ({
      ...getPatientWithImageUrl(row),
      source:
        row.dentalId == null ? ("referral" as const) : ("dental" as const),
    }));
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

  // Everything the referral PDF prints: the referral, the consult it came
  // from (with doctor and diagnoses), the patient, and the partner it went to.
  // Rendering happens in /api/referrals/[id]/pdf, which calls this.
  getDentalPdfData: protectedProcedure
    .input(z.object({ id: z.number().int().positive().max(PG_INTEGER_MAX) }))
    .query(async ({ input }) => {
      const [row] = await db
        .select({
          referral: {
            id: dental.id,
            reason: dental.referredFor,
            priority: dental.referralPriority,
            notes: dental.referralNotes,
            facility: dental.recommendedFacility,
            createdAt: referrals.createdAt,
            guardiansContacted: referrals.guardiansContacted,
            classOfService: referrals.classOfService,
            descriptionOfService: referrals.descriptionOfService,
            patientSummaryFromScreening: referrals.patientSummaryFromScreening,
            remarksAtBooth: referrals.remarksAtBooth,
          },
          partner: { name: referralPartners.name },
          visitDate: visits.date,
          patient: {
            id: patients.id,
            name: patients.name,
            gender: patients.gender,
            dateOfBirth: patients.dateOfBirth,
            drugAllergy: patients.drugAllergy,
          },
          village: { code: villageCodes.code, name: villageCodes.name },
        })
        .from(dental)
        .innerJoin(referrals, eq(referrals.dentalId, dental.id))
        .leftJoin(
          referralPartners,
          eq(referrals.referredToId, referralPartners.id),
        )
        .innerJoin(visits, eq(dental.visitId, visits.id))
        .innerJoin(patients, eq(visits.patientId, patients.id))
        .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
        .where(
          and(eq(dental.id, input.id), ne(dental.referredFor, "not referred")),
        )
        .limit(1);
      if (!row) throwNotFound("Dental referral not found");
      return row;
    }),

  getPdfData: protectedProcedure
    // Bounded to the id column, so an out-of-range id from the PDF URL is a
    // 400 instead of a Postgres error.
    .input(z.object({ id: z.number().int().positive().max(PG_INTEGER_MAX) }))
    .query(async ({ input }) => {
      const row = await fetchReferralForPdf(input.id);
      if (!row) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Referral not found",
        });
      }

      const diagnoses = await fetchConsultDiagnoses(row.consult.id);
      return { ...row, diagnoses };
    }),

  /**
   * Compact patientId -> newest referral id map, used by the referral search
   * layout. The full `list` query includes long text fields and every joined
   * patient/village column, which is far too much to load just to build links.
   */
  latestByPatient: protectedProcedure.query(async () => {
    return db
      .selectDistinctOn([visits.patientId], {
        patientId: visits.patientId,
        referralId: referrals.id,
      })
      .from(referrals)
      .leftJoin(consults, eq(referrals.consultId, consults.id))
      .leftJoin(dental, eq(referrals.dentalId, dental.id))
      .innerJoin(
        visits,
        eq(visits.id, sql`coalesce(${consults.visitId}, ${dental.visitId})`),
      )
      .orderBy(visits.patientId, desc(referrals.createdAt), desc(referrals.id));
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

  // Standalone/internal create path used by tests and tooling. Normal flows
  // create the referral through the consult-embedded path; this one keeps the
  // same category validation and initial state.
  create: protectedProcedure
    .input(
      z.object({
        consultId: z.number().int(),
        referredFor: z.enum(REFERRAL_CATEGORIES),
        referralSummary: referralSummarySchema,
        referralNotes: z.string().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      return insertReferral(db, input);
    }),

  // Update referral state
  updateState: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        referralState: referralStateSchema,
      }),
    )
    .mutation(({ input }) => {
      const { id, ...updateData } = input;
      return updateReferralFields(id, updateData);
    }),

  // Update only the referral booth fields, so saving the booth section can
  // never overwrite other sections that changed since the caller loaded it.
  // The "Not applicable" guardians rule is re-derived here from the patient's
  // age on the referral date so the server does not trust the client.
  updateBooth: protectedProcedure
    .input(updateReferralBoothInput)
    .mutation(async ({ input }) => {
      const { id, ...boothData } = input;

      const [context] = await enrichedReferralQuery()
        .where(eq(referrals.id, id))
        .limit(1);

      if (!context) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Referral not found",
        });
      }

      const isAdult =
        calculateAge(context.patientDateOfBirth, context.createdAt) >=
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

      return updateReferralFields(id, boothData);
    }),

  // Update only the referral party fields, so saving the party section can
  // never overwrite other sections that changed since the caller loaded it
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
