import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, asc, eq, getTableColumns } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { dental, dentalDiagnosis, files, visits } from "@/db/schema";
import type { Dental, DentalWithDiagnoses } from "@/db/schema";
import { dentalSchema } from "@/lib/validation/dental";
import { mapDrizzleError, throwNotFound } from "@/server/utils/dbErrors";
import { fileStorage } from "@/server/utils/s3";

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

/** The visit a dental record belongs to and the mouth photo it links (each `null` if none). */
async function fetchDentalLinks(id: number) {
  const [record] = await db
    .select({
      visitId: dental.visitId,
      mouthPhotoFileId: dental.mouthPhotoFileId,
    })
    .from(dental)
    .where(eq(dental.id, id));
  if (!record) throwNotFound(`Dental record ${id} not found`);
  return record;
}

/**
 * Rejects a mouth photo that isn't one of the visit's patient's (non-deleted) files, so a
 * record can't point at another patient's document.
 */
async function assertPhotoBelongsToVisit(
  visitId: number | null,
  mouthPhotoFileId: number,
) {
  if (visitId === null) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Dental record has no visit to check the mouth photo against",
    });
  }
  const [match] = await db
    .select({ id: files.id })
    .from(files)
    .innerJoin(visits, eq(visits.patientId, files.patientId))
    .where(
      and(
        eq(files.id, mouthPhotoFileId),
        eq(files.isDeleted, false),
        eq(visits.id, visitId),
      ),
    )
    .limit(1);
  if (!match) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Mouth photo does not belong to this patient",
    });
  }
}

/**
 * A view link for a mouth photo, or `null` if there is no photo or its file was deleted.
 * Links expire after an hour, so refetch rather than storing them.
 */
async function getMouthPhotoUrl(mouthPhotoFileId: number | null) {
  if (mouthPhotoFileId === null) return null;
  const [file] = await db
    .select({
      s3Key: files.s3Key,
      fileName: files.fileName,
      contentType: files.contentType,
    })
    .from(files)
    .where(and(eq(files.id, mouthPhotoFileId), eq(files.isDeleted, false)))
    .limit(1);
  if (!file) return null;
  return fileStorage.getViewUrl(file.s3Key, file.fileName, file.contentType);
}

/** Adds the view link for the record's mouth photo (see `getMouthPhotoUrl`). */
async function withMouthPhotoUrl<T extends Dental>(record: T) {
  return {
    ...record,
    mouthPhotoUrl: await getMouthPhotoUrl(record.mouthPhotoFileId),
  };
}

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
  mapDrizzleError(error, {
    uniqueMessage: "A dental record already exists for this visit.",
  });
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

      if (dentalData.mouthPhotoFileId != null) {
        await assertPhotoBelongsToVisit(
          dentalData.visitId,
          dentalData.mouthPhotoFileId,
        );
      }

      try {
        const dentalRecord = await db.transaction(async (tx) => {
          const [inserted] = await tx
            .insert(dental)
            .values(dentalData)
            .returning();
          await insertDiagnoses(tx, inserted.id, diagnoses);
          return withDiagnoses(tx, inserted);
        });
        return await withMouthPhotoUrl(dentalRecord);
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
        .where(eq(dental.visitId, input.visitId));

      return dentalRecord
        ? withMouthPhotoUrl(await withDiagnoses(db, dentalRecord))
        : null;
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

      // Only a newly linked photo is checked: the form resends the saved one on every
      // save, and that must keep working after its file is deleted from the documents.
      if (updateData.mouthPhotoFileId != null) {
        const current = await fetchDentalLinks(id);
        if (updateData.mouthPhotoFileId !== current.mouthPhotoFileId) {
          await assertPhotoBelongsToVisit(
            current.visitId,
            updateData.mouthPhotoFileId,
          );
        }
      }

      const updatedDental = await db
        .transaction(async (tx) => {
          // Drizzle rejects an empty SET, so a diagnoses-only update just
          // looks the record up.
          const [updated] =
            Object.keys(updateData).length > 0
              ? await tx
                  .update(dental)
                  .set(updateData)
                  .where(eq(dental.id, id))
                  .returning()
              : await tx.select().from(dental).where(eq(dental.id, id));

          if (!updated) throwNotFound(`Dental record ${id} not found`);

          if (diagnoses) {
            await tx
              .delete(dentalDiagnosis)
              .where(eq(dentalDiagnosis.dentalId, id));
            await insertDiagnoses(tx, id, diagnoses);
          }
          return withDiagnoses(tx, updated);
        })
        .catch((error: unknown) => {
          const wrapped = error as {
            constraint_name?: string;
            cause?: { constraint_name?: string };
          };
          if (
            (wrapped.cause?.constraint_name ?? wrapped.constraint_name) ===
            "dental_referral_already_issued"
          ) {
            throw new TRPCError({
              code: "CONFLICT",
              message:
                "This dental referral has already been issued. Manage its status on the Referrals page.",
            });
          }
          throw error;
        });
      return withMouthPhotoUrl(updatedDental);
    }),
});

export type CreateDentalInput = z.infer<typeof createDentalInput>;
export type UpdateDentalInput = z.infer<typeof updateDentalInput>;
