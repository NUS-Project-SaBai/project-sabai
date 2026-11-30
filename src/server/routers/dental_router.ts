import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { desc, eq, getTableColumns } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { dental } from "@/db/schema";
import { dentalSchema } from "@/lib/validation/dental";

/** Every dental field is optional; `null` explicitly clears it on update. */
const dentalFields = dentalSchema.partial();

const createDentalInput = dentalFields.extend({
  visitId: z.number().int().positive(),
});

const updateDentalInput = dentalFields.extend({
  id: z.number().int().positive(),
});

export const dentalRouter = router({
  /**
   * Creates a dental consultation record for a patient visit.
   */
  create: protectedProcedure
    .input(createDentalInput)
    .mutation(async ({ input }) => {
      const [dentalRecord] = await db.insert(dental).values(input).returning();
      return dentalRecord;
    }),

  /**
   * Retrieves the dental record for a visit, or `null` if none exists.
   * `visit_id` is not unique on `dental`, so the newest record wins if
   * duplicates exist.
   */
  getByVisitId: protectedProcedure
    .input(z.object({ visitId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const [dentalRecord] = await db
        .select(getTableColumns(dental))
        .from(dental)
        .where(eq(dental.visitId, input.visitId))
        .orderBy(desc(dental.id))
        .limit(1);

      return dentalRecord ?? null;
    }),

  /**
   * Updates a dental record by its ID. Only provided fields are changed;
   * pass `null` to clear a field.
   */
  update: protectedProcedure
    .input(updateDentalInput)
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;

      const [updatedDental] = await db
        .update(dental)
        .set(updateData)
        .where(eq(dental.id, id))
        .returning();

      if (!updatedDental) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Dental record ${id} not found`,
        });
      }
      return updatedDental;
    }),
});

export type CreateDentalInput = z.infer<typeof createDentalInput>;
export type UpdateDentalInput = z.infer<typeof updateDentalInput>;
