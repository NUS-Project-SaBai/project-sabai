import { z } from "zod";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { villageCodes } from "@/db/schema/villageCodes";
import { eq, desc } from "drizzle-orm";
import { mapDrizzleError, throwNotFound } from "@/server/utils/dbErrors";
import { villageCodeFormSchema } from "@/lib/validation/villageCodes";

function handleVillageCodeError(error: unknown): never {
  mapDrizzleError(error, {
    uniqueMessage: "Another village already has this code.",
  });
}

export const villageCodesRouter = router({
  list: protectedProcedure
    .input(z.object({ includeHidden: z.boolean().default(false) }))
    .query(async ({ input }) =>
      db.query.villageCodes.findMany({
        where: input.includeHidden
          ? undefined
          : eq(villageCodes.isVisible, true),
        orderBy: [desc(villageCodes.createdAt)],
      }),
    ),

  getById: protectedProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const result = await db.query.villageCodes.findFirst({
        where: eq(villageCodes.id, input.id),
      });
      return result || null;
    }),

  create: protectedProcedure
    .input(
      villageCodeFormSchema.extend({
        isVisible: z.boolean().default(true),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        const [newCode] = await db
          .insert(villageCodes)
          .values(input)
          .returning();
        return newCode;
      } catch (error) {
        handleVillageCodeError(error);
      }
    }),

  update: protectedProcedure
    .input(
      villageCodeFormSchema.partial().extend({
        id: z.number(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, ...data } = input;

      let updated;
      try {
        [updated] = await db
          .update(villageCodes)
          .set(data)
          .where(eq(villageCodes.id, id))
          .returning();
      } catch (error) {
        handleVillageCodeError(error);
      }

      if (!updated) {
        throwNotFound("Village code not found");
      }

      return updated;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number() }))
    .mutation(async ({ input }) => {
      let deleted;
      try {
        [deleted] = await db
          .delete(villageCodes)
          .where(eq(villageCodes.id, input.id))
          .returning();
      } catch (error) {
        mapDrizzleError(error, {
          fkMessage:
            "This village code is still referenced by visits and cannot be deleted.",
        });
      }

      if (!deleted) {
        throwNotFound("Village code not found");
      }

      return deleted;
    }),
});
