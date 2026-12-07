import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { eyesight } from "@/db/schema";
import { visualAcuitySchema, pinholeSchema } from "@/lib/validation/eyesight";
import { throwNotFound } from "@/server/utils/dbErrors";

const selectEyesightFields = {
  id: eyesight.id,
  visitId: eyesight.visitId,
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

// Astigmatism and prescribed-glasses fields stay free text until the clinic
// confirms its dioptric recording convention.
const createEyesightInput = z.object({
  visitId: z.number().int().positive(),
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

const updateEyesightInput = createEyesightInput.partial().extend({
  id: z.number().int().positive(),
});

export const eyesightRouter = router({
  /**
   * Creates the visit's eyesight record, or overwrites the existing one. Two
   * concurrent saves can both choose create from a stale read; upserting on
   * the unique `visitId` lets both succeed.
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

  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await db.delete(eyesight).where(eq(eyesight.id, input.id));
      return { success: true };
    }),
});

export type CreateEyesightInput = z.infer<typeof createEyesightInput>;
