import { z } from "zod";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { visits, patients } from "@/db/schema/patients";
import { villageCodes } from "@/db/schema/villageCodes";
import { eq, desc, and, gte } from "drizzle-orm";
import { mapDrizzleError } from "@/server/utils/dbErrors";
import { assertVillageCodeAssignable } from "@/server/utils/assignments";

export const VISIT_IN_USE_MESSAGE =
  "This visit has consults or dental records and cannot be deleted.";

const selectVisitFields = {
  id: visits.id,
  date: visits.date,
  patientId: visits.patientId,
  villageCodeId: visits.villageCodeId,
  villageCode: villageCodes.code,
  villageCodeName: villageCodes.name,
  villageCodeColor: villageCodes.colorHex,
};

const selectVisitWithPatientNameFields = {
  ...selectVisitFields,
  patientName: patients.name,
};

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

  create: protectedProcedure
    .input(
      z.object({
        patientId: z.number().int(),
        villageCodeId: z.number().int(),
        date: z.coerce.date().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      // A hidden village is kept for old visits but not offered for new ones.
      await assertVillageCodeAssignable(db, input.villageCodeId);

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

  update: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        patientId: z.number().int().optional(),
        villageCodeId: z.number().int().optional(),
        date: z.coerce.date().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;

      // Moving a visit to another village is a new assignment; keeping its
      // current (possibly now hidden) village is not.
      if (updateData.villageCodeId !== undefined) {
        const [current] = await db
          .select({ villageCodeId: visits.villageCodeId })
          .from(visits)
          .where(eq(visits.id, id))
          .limit(1);
        if (current && current.villageCodeId !== updateData.villageCodeId) {
          await assertVillageCodeAssignable(db, updateData.villageCodeId);
        }
      }

      const [result] = await db
        .update(visits)
        .set(updateData)
        .where(eq(visits.id, id))
        .returning();

      return result || null;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input }) => {
      // Vitals and eyesight cascade with the visit; consults and dental block it.
      let result;
      try {
        [result] = await db
          .delete(visits)
          .where(eq(visits.id, input.id))
          .returning({ id: visits.id });
      } catch (error) {
        mapDrizzleError(error, { fkMessage: VISIT_IN_USE_MESSAGE });
      }

      return { success: !!result };
    }),
});
