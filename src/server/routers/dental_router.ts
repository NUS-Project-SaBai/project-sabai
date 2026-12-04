import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { asc, desc, eq, getTableColumns } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { dental, dentalDiagnosis } from "@/db/schema";
import type { Dental, DentalWithDiagnoses } from "@/db/schema";
import { dentalSchema } from "@/lib/validation/dental";

/** Every dental field is optional; `null` explicitly clears it on update. */
const dentalFields = dentalSchema.partial();

/**
 * The full list of diagnosis descriptions for a consultation, in display
 * order. Blank entries are rejected; the form drops them before sending.
 */
const diagnosesField = z.array(z.string().trim().min(1)).optional();

const createDentalInput = dentalFields.extend({
  visitId: z.number().int().positive(),
  diagnoses: diagnosesField,
});

const updateDentalInput = dentalFields.extend({
  id: z.number().int().positive(),
  diagnoses: diagnosesField,
});

type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

const insertDiagnoses = async (
  tx: DbOrTx,
  dentalId: number,
  descriptions: string[],
) => {
  if (descriptions.length === 0) return;
  await tx
    .insert(dentalDiagnosis)
    .values(descriptions.map((description) => ({ dentalId, description })));
};

/** Attaches a record's diagnoses, oldest first (the order they were entered). */
const withDiagnoses = async (
  tx: DbOrTx,
  record: Dental,
): Promise<DentalWithDiagnoses> => {
  const diagnoses = await tx
    .select()
    .from(dentalDiagnosis)
    .where(eq(dentalDiagnosis.dentalId, record.id))
    .orderBy(asc(dentalDiagnosis.id));
  return { ...record, diagnoses };
};

/** A visit has at most one dental record, enforced by `dental_visit_id_unique`. */
function handleDuplicateDentalRecordError(error: unknown): never {
  const dbError = error as {
    code?: string;
    cause?: { code?: string };
  };

  if ((dbError.cause?.code ?? dbError.code) === "23505") {
    throw new TRPCError({
      code: "CONFLICT",
      message: "A dental record already exists for this visit.",
    });
  }
  throw error;
}

export const dentalRouter = router({
  /**
   * Creates a dental consultation record for a patient visit, with its
   * diagnoses, in a single transaction. Throws CONFLICT if the visit already
   * has a dental record.
   */
  create: protectedProcedure
    .input(createDentalInput)
    .mutation(async ({ input }) => {
      const { diagnoses = [], ...dentalData } = input;

      try {
        return await db.transaction(async (tx) => {
          const [dentalRecord] = await tx
            .insert(dental)
            .values(dentalData)
            .returning();
          await insertDiagnoses(tx, dentalRecord.id, diagnoses);
          return withDiagnoses(tx, dentalRecord);
        });
      } catch (error) {
        handleDuplicateDentalRecordError(error);
      }
    }),

  /**
   * Retrieves the dental record for a visit with its diagnoses, or `null` if
   * none exists.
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

      return dentalRecord ? withDiagnoses(db, dentalRecord) : null;
    }),

  /**
   * Updates a dental record by its ID. Only provided fields are changed;
   * pass `null` to clear a field. A provided `diagnoses` list replaces the
   * record's diagnoses; omit it to leave them untouched.
   */
  update: protectedProcedure
    .input(updateDentalInput)
    .mutation(async ({ input }) => {
      const { id, diagnoses, ...updateData } = input;

      return db.transaction(async (tx) => {
        // Drizzle rejects an empty SET, so a diagnoses-only update just
        // looks the record up.
        const [updatedDental] =
          Object.keys(updateData).length > 0
            ? await tx
                .update(dental)
                .set(updateData)
                .where(eq(dental.id, id))
                .returning()
            : await tx.select().from(dental).where(eq(dental.id, id));

        if (!updatedDental) {
          throw new TRPCError({
            code: "NOT_FOUND",
            message: `Dental record ${id} not found`,
          });
        }

        if (diagnoses) {
          await tx
            .delete(dentalDiagnosis)
            .where(eq(dentalDiagnosis.dentalId, id));
          await insertDiagnoses(tx, id, diagnoses);
        }
        return withDiagnoses(tx, updatedDental);
      });
    }),
});

export type CreateDentalInput = z.infer<typeof createDentalInput>;
export type UpdateDentalInput = z.infer<typeof updateDentalInput>;
