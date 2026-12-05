import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { puberty } from "@/db/schema/vitals";
import { GENDER_VALUES } from "@/lib/constants/patients";
import {
  PUBERTY_AGE_PAIRS,
  VITAL_PUBERTY_FLAGS_BY_GENDER,
} from "@/lib/constants/puberty";

/**
 * Common select fields for puberty queries to ensure consistency
 * and reduce code duplication across different procedures.
 */
const selectPubertyFields = {
  id: puberty.id,
  pubarche: puberty.pubarche,
  pubarcheAge: puberty.pubarcheAge,
  thelarche: puberty.thelarche,
  thelarcheAge: puberty.thelarcheAge,
  menarche: puberty.menarche,
  menarcheAge: puberty.menarcheAge,
  voiceChange: puberty.voiceChange,
  voiceChangeAge: puberty.voiceChangeAge,
  testicularGrowth: puberty.testicularGrowth,
  testicularGrowthAge: puberty.testicularGrowthAge,
  additionalNotes: puberty.additionalNotes,
  vitalId: puberty.vitalId,
};

const pubertyAgePairs = PUBERTY_AGE_PAIRS;

/**
 * Enforces that an age is only set when its milestone is true, and — when the
 * caller supplies the patient's gender — that only milestones belonging to
 * that gender are written. The router input has no patient link, so gender is
 * optional: without it, scoping is skipped rather than guessed.
 */
function validatePubertyAges(
  data: Record<string, unknown>,
  ctx: z.RefinementCtx,
) {
  for (const { flag, age } of pubertyAgePairs) {
    if (data[flag] === false && data[age] !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: `${age} must not be set when ${flag} is false`,
        path: [age],
      });
    }
  }

  const gender = data.gender;
  if (gender !== "male" && gender !== "female") return;
  const allowed: readonly string[] = VITAL_PUBERTY_FLAGS_BY_GENDER[gender];
  for (const { flag } of pubertyAgePairs) {
    if (!allowed.includes(flag) && data[flag] !== undefined) {
      ctx.addIssue({
        code: "custom",
        message: `${flag} is not screened for ${gender} patients`,
        path: [flag],
      });
    }
  }
}

// Base object used for schema derivation — superRefine is applied per schema below
// because ZodEffects (returned by superRefine) does not support .omit()/.partial().
const pubertyBaseShape = z.object({
  pubarche: z.boolean().optional(),
  pubarcheAge: z.number().int().positive().optional(),
  thelarche: z.boolean().optional(),
  thelarcheAge: z.number().int().positive().optional(),
  menarche: z.boolean().optional(),
  menarcheAge: z.number().int().positive().optional(),
  voiceChange: z.boolean().optional(),
  voiceChangeAge: z.number().int().positive().optional(),
  testicularGrowth: z.boolean().optional(),
  testicularGrowthAge: z.number().int().positive().optional(),
  additionalNotes: z.string().optional(),
  vitalId: z.number().int().positive(),
  // Optional patient gender: when supplied, milestones outside that gender's
  // list are rejected. The vitals input carries no patient link, so callers
  // that know the gender should pass it.
  gender: z.enum(GENDER_VALUES).optional(),
});

/**
 * Input validation schema for creating puberty records.
 */
const createPubertyInput = pubertyBaseShape.superRefine(validatePubertyAges);

/**
 * Input validation schema for updating puberty records.
 */
const updatePubertyInput = pubertyBaseShape
  .omit({ vitalId: true })
  .partial()
  .extend({
    id: z.number().int().positive(),
  })
  .superRefine(validatePubertyAges);

/**
 * Input validation schema for updating puberty records by vitalsId.
 */
const updatePubertyInputByVitalsId = pubertyBaseShape
  .omit({ vitalId: true }) // We want it to always be attached to the same vital object
  .partial()
  .extend({
    vitalId: z.number().int().positive(),
  })
  .superRefine(validatePubertyAges);

export const pubertyRouter = router({
  /**
   * Creates a new puberty record for a vitals record.
   */
  create: protectedProcedure
    .input(createPubertyInput)
    .mutation(async ({ input }) => {
      const values = { ...input };
      delete values.gender;
      const [pubertyRecord] = await db
        .insert(puberty)
        .values(values)
        .returning(selectPubertyFields);
      return pubertyRecord;
    }),

  /**
   * Retrieves a puberty record by its primary ID.
   */
  getById: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .query(async ({ input }) => {
      const pubertyRecord = await db
        .select(selectPubertyFields)
        .from(puberty)
        .where(eq(puberty.id, input.id))
        .limit(1);

      return pubertyRecord[0] ?? null;
    }),

  /**
   * Retrieves a puberty record by its vital ID.
   */
  getByVitalId: protectedProcedure
    .input(z.object({ vitalId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const pubertyRecord = await db
        .select(selectPubertyFields)
        .from(puberty)
        .where(eq(puberty.vitalId, input.vitalId))
        .limit(1);

      return pubertyRecord[0] ?? null;
    }),

  /**
   * Updates a puberty record by its primary ID.
   * Only updates provided fields (partial update).
   */
  update: protectedProcedure
    .input(updatePubertyInput)
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;
      delete updateData.gender;

      const [updatedPuberty] = await db
        .update(puberty)
        .set(updateData)
        .where(eq(puberty.id, id))
        .returning();

      return updatedPuberty ?? null;
    }),

  /**
   * Updates a puberty record by vital ID.
   * Only updates provided fields (partial update).
   */
  updateByVitalId: protectedProcedure
    .input(updatePubertyInputByVitalsId)
    .mutation(async ({ input }) => {
      const { vitalId, ...updateData } = input;
      delete updateData.gender;

      const [updatedPuberty] = await db
        .update(puberty)
        .set(updateData)
        .where(eq(puberty.vitalId, vitalId))
        .returning();

      return updatedPuberty ?? null;
    }),

  /**
   * Deletes a puberty record by its primary ID.
   */
  delete: protectedProcedure
    .input(z.object({ id: z.number().int().positive() }))
    .mutation(async ({ input }) => {
      await db.delete(puberty).where(eq(puberty.id, input.id));
      return { success: true };
    }),
});

// Export types for use in other parts of the application
export type CreatePubertyInput = z.infer<typeof createPubertyInput>;
export type UpdatePubertyInput = z.infer<typeof updatePubertyInput>;
export type UpdatePubertyInputByVitalsId = z.infer<
  typeof updatePubertyInputByVitalsId
>;
