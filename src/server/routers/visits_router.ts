import { z } from "zod";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { visits, patients } from "@/db/schema/patients";
import { villageCodes } from "@/db/schema/villageCodes";
import { eq, desc, and, gte } from "drizzle-orm";
import { mapDrizzleError } from "@/server/utils/dbErrors";
import { blankToNull } from "@/lib/validation/text";

/**
 * Common select fields for visits joined to the village code, to ensure
 * consistency and reduce code duplication across procedures.
 */
const selectVisitFields = {
  id: visits.id,
  date: visits.date,
  patientId: visits.patientId,
  villageCodeId: visits.villageCodeId,
  registrationRemarks: visits.registrationRemarks,
  villageCodeName: villageCodes.name,
  villageCodeColor: villageCodes.colorHex,
};

/**
 * `list` and `getById` also expose the patient's name; `getByPatientId` omits
 * it because the caller already knows which patient it asked for.
 */
const selectVisitWithPatientNameFields = {
  id: selectVisitFields.id,
  date: selectVisitFields.date,
  patientId: selectVisitFields.patientId,
  villageCodeId: selectVisitFields.villageCodeId,
  registrationRemarks: selectVisitFields.registrationRemarks,
  patientName: patients.name,
  villageCodeName: selectVisitFields.villageCodeName,
  villageCodeColor: selectVisitFields.villageCodeColor,
};

const optionalRegistrationRemarks = z.string().nullish().transform(blankToNull);

export const visitsRouter = router({
  // List all visits with patient and village code details
  list: protectedProcedure.query(async () => {
    const result = await db
      .select(selectVisitWithPatientNameFields)
      .from(visits)
      .innerJoin(patients, eq(visits.patientId, patients.id))
      .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
      .orderBy(desc(visits.date));

    return result;
  }),

  // Get single visit by ID with patient and village code details
  getById: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ input }) => {
      const [result] = await db
        .select(selectVisitWithPatientNameFields)
        .from(visits)
        .innerJoin(patients, eq(visits.patientId, patients.id))
        .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
        .where(eq(visits.id, input.id))
        .limit(1);

      return result || null;
    }),

  // Get visits by patient ID
  getByPatientId: protectedProcedure
    .input(z.object({ patientId: z.number().int() }))
    .query(async ({ input }) => {
      const result = await db
        .select(selectVisitFields)
        .from(visits)
        .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
        .where(eq(visits.patientId, input.patientId))
        .orderBy(desc(visits.date));

      return result;
    }),

  // Check if a visit was created for the patient within the last minute
  hasRecentVisit: protectedProcedure
    .input(z.object({ patientId: z.number().int() }))
    .query(async ({ input }) => {
      const DUPLICATE_WINDOW_MS = 60 * 1000;
      const windowStart = new Date(Date.now() - DUPLICATE_WINDOW_MS);

      const [recentVisit] = await db
        .select({ id: visits.id, date: visits.date })
        .from(visits)
        .where(
          and(
            eq(visits.patientId, input.patientId),
            gte(visits.date, windowStart),
          ),
        )
        .orderBy(desc(visits.date))
        .limit(1);

      return {
        hasRecentVisit: !!recentVisit,
        existingVisitDate: recentVisit?.date ?? null,
      };
    }),

  // Create new visit
  create: protectedProcedure
    .input(
      z.object({
        patientId: z.number().int(),
        villageCodeId: z.number().int(),
        date: z.coerce.date().optional(),
        registrationRemarks: optionalRegistrationRemarks,
      }),
    )
    .mutation(async ({ input }) => {
      try {
        const [newVisit] = await db.insert(visits).values(input).returning();

        return newVisit;
      } catch (error) {
        mapDrizzleError(error, {
          fkMessage:
            "The selected patient or village code no longer exists. It may have been deleted; please refresh and try again.",
        });
      }
    }),

  // Update visit
  update: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        patientId: z.number().int().optional(),
        villageCodeId: z.number().int().optional(),
        date: z.coerce.date().optional(),
        registrationRemarks: optionalRegistrationRemarks,
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;
      const [result] = await db
        .update(visits)
        .set(updateData)
        .where(eq(visits.id, id))
        .returning();

      return result || null;
    }),

  // Delete visit
  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input }) => {
      const [result] = await db
        .delete(visits)
        .where(eq(visits.id, input.id))
        .returning({ id: visits.id });

      return { success: !!result };
    }),
});
