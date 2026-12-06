import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, getTableColumns } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { dental, files, visits, type Dental } from "@/db/schema";
import { dentalSchema } from "@/lib/validation/dental";
import { fileStorage } from "@/server/utils/s3";

/** Every dental field is optional; `null` explicitly clears it on update. */
const dentalFields = dentalSchema.partial();

const createDentalInput = dentalFields.extend({
  visitId: z.number().int().positive(),
});

const updateDentalInput = dentalFields.extend({
  id: z.number().int().positive(),
});

function dentalNotFound(id: number) {
  return new TRPCError({
    code: "NOT_FOUND",
    message: `Dental record ${id} not found`,
  });
}

/** The visit a dental record belongs to and the mouth photo it links (each `null` if none). */
async function fetchDentalLinks(id: number) {
  const [record] = await db
    .select({
      visitId: dental.visitId,
      mouthPhotoFileId: dental.mouthPhotoFileId,
    })
    .from(dental)
    .where(eq(dental.id, id));
  if (!record) throw dentalNotFound(id);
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
async function withMouthPhotoUrl(record: Dental) {
  return {
    ...record,
    mouthPhotoUrl: await getMouthPhotoUrl(record.mouthPhotoFileId),
  };
}

export const dentalRouter = router({
  /**
   * Creates a dental consultation record for a patient visit.
   */
  create: protectedProcedure
    .input(createDentalInput)
    .mutation(async ({ input }) => {
      if (input.mouthPhotoFileId != null) {
        await assertPhotoBelongsToVisit(input.visitId, input.mouthPhotoFileId);
      }
      const [dentalRecord] = await db.insert(dental).values(input).returning();
      return withMouthPhotoUrl(dentalRecord);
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

      return dentalRecord ? withMouthPhotoUrl(dentalRecord) : null;
    }),

  /**
   * Updates a dental record by its ID. Only provided fields are changed;
   * pass `null` to clear a field.
   */
  update: protectedProcedure
    .input(updateDentalInput)
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;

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

      const [updatedDental] = await db
        .update(dental)
        .set(updateData)
        .where(eq(dental.id, id))
        .returning();

      if (!updatedDental) throw dentalNotFound(id);
      return withMouthPhotoUrl(updatedDental);
    }),
});

export type CreateDentalInput = z.infer<typeof createDentalInput>;
export type UpdateDentalInput = z.infer<typeof updateDentalInput>;
