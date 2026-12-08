import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { eyesight } from "@/db/schema";
import { visualAcuitySchema, pinholeSchema } from "@/lib/validation/eyesight";
import { throwNotFound } from "@/server/utils/dbErrors";

/**
 * Common select fields for eyesight queries to ensure consistency
 * and reduce code duplication across different procedures.
 */
const selectEyesightFields = {
  id: eyesight.id,
  visitId: eyesight.visitId,
  rightEyeDegreeAfterGlasses: eyesight.rightEyeDegreeAfterGlasses,
  leftEyeDegreeAfterGlasses: eyesight.leftEyeDegreeAfterGlasses,
  leftEyeDegree: eyesight.leftEyeDegree,
  rightEyeDegree: eyesight.rightEyeDegree,
  leftEyePinhole: eyesight.leftEyePinhole,
  rightEyePinhole: eyesight.rightEyePinhole,
  leftAstigmatism: eyesight.leftAstigmatism,
  rightAstigmatism: eyesight.rightAstigmatism,
  comments: eyesight.comments,
  leftPrescribedGlassesDegree: eyesight.leftPrescribedGlassesDegree,
  rightPrescribedGlassesDegree: eyesight.rightPrescribedGlassesDegree,
};

/**
 * Input validation schema for creating eyesight records.
 * Acuity (degree) and pinhole fields are format-validated via shared schemas;
 * astigmatism and prescribed-glasses fields remain free text pending
 * confirmation of the clinic's dioptric recording convention.
 */
const createEyesightInput = z.object({
  visitId: z.number().int().positive(),
  rightEyeDegreeAfterGlasses: visualAcuitySchema.nullable(),
  leftEyeDegreeAfterGlasses: visualAcuitySchema.nullable(),
  leftEyeDegree: visualAcuitySchema,
  rightEyeDegree: visualAcuitySchema,
  leftEyePinhole: pinholeSchema,
  rightEyePinhole: pinholeSchema,
  leftAstigmatism: z.string().optional(),
  rightAstigmatism: z.string().optional(),
  comments: z.string().optional(),
  leftPrescribedGlassesDegree: z.string().optional(),
  rightPrescribedGlassesDegree: z.string().optional(),
});

/**
 * Input validation schema for updating eyesight records.
 * All fields from create are optional for partial updates.
 */
const updateEyesightInput = createEyesightInput.partial().extend({
  id: z.number().int().positive(),
});

export const eyesightRouter = router({
  /**
   * Creates the eyesight record for a patient visit, or overwrites it when the
   * visit already has one. The client picks create-vs-update from a prior read,
   * so two concurrent saves can both choose create; upserting on the unique
   * `visitId` makes that race converge instead of failing one caller.
   */
  create: protectedProcedure
    .input(createEyesightInput)
    .mutation(async ({ input }) => {
      const [eyesightRecord] = await db
        .insert(eyesight)
        .values(input)
        .onConflictDoUpdate({
          target: eyesight.visitId,
          set: {
            rightEyeDegreeAfterGlasses: input.rightEyeDegreeAfterGlasses,
            leftEyeDegreeAfterGlasses: input.leftEyeDegreeAfterGlasses,
            leftEyeDegree: input.leftEyeDegree,
            rightEyeDegree: input.rightEyeDegree,
            leftEyePinhole: input.leftEyePinhole,
            rightEyePinhole: input.rightEyePinhole,
            leftAstigmatism: input.leftAstigmatism,
            rightAstigmatism: input.rightAstigmatism,
            comments: input.comments,
            leftPrescribedGlassesDegree: input.leftPrescribedGlassesDegree,
            rightPrescribedGlassesDegree: input.rightPrescribedGlassesDegree,
          },
        })
        .returning();
      return eyesightRecord;
    }),

  /**
   * Retrieves an eyesight record by its ID.
   */
  getById: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const eyesightRecord = await db
        .select(selectEyesightFields)
        .from(eyesight)
        .where(eq(eyesight.id, input.id))
        .limit(1);

      return eyesightRecord[0] ?? null;
    }),

  /**
   * Retrieves an eyesight record by visit ID.
   */
  getByVisitId: protectedProcedure
    .input(z.object({ visitId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const eyesightRecord = await db
        .select(selectEyesightFields)
        .from(eyesight)
        .where(eq(eyesight.visitId, input.visitId))
        .limit(1);

      return eyesightRecord[0] ?? null;
    }),

  /**
   * Updates an eyesight record by its ID.
   * Only updates provided fields (partial update).
   */
  update: protectedProcedure
    .input(updateEyesightInput)
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;

      const [updatedEyesight] = await db
        .update(eyesight)
        .set(updateData)
        .where(eq(eyesight.id, id))
        .returning();

      if (!updatedEyesight) {
        throwNotFound("Eyesight record not found");
      }

      return updatedEyesight;
    }),

  updateByVisitId: protectedProcedure
    .input(
      createEyesightInput.partial().extend({
        visitId: z.number().int().positive(),
      }),
    )
    .mutation(async ({ input }) => {
      const { visitId, ...updateData } = input;

      const [updatedEyesight] = await db
        .update(eyesight)
        .set(updateData)
        .where(eq(eyesight.visitId, visitId))
        .returning();

      if (!updatedEyesight) {
        throwNotFound("Eyesight record not found");
      }

      return updatedEyesight;
    }),

  /**
   * Deletes an eyesight record by its ID.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await db.delete(eyesight).where(eq(eyesight.id, input.id));
      return { success: true };
    }),
});

// Export types for use in other parts of the application
export type Eyesight = typeof eyesight.$inferSelect;
export type NewEyesight = typeof eyesight.$inferInsert;
export type CreateEyesightInput = z.infer<typeof createEyesightInput>;
export type UpdateEyesightInput = z.infer<typeof updateEyesightInput>;
