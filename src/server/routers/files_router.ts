import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { dentalAttachments, files, patients, visits } from "@/db/schema";
import { fileStorage, patientKeyPrefix } from "@/server/utils/s3";
import { getFileError } from "@/lib/utils/files";
import { throwNotFound } from "@/server/utils/dbErrors";

function badRequest(message: string) {
  return new TRPCError({ code: "BAD_REQUEST", message });
}

function throwIfMissing(row: unknown, id: number) {
  if (!row) {
    throwNotFound(`File ${id} not found`);
  }
}

async function assertVisitBelongsToPatient(visitId: number, patientId: number) {
  const [visit] = await db
    .select({ id: visits.id })
    .from(visits)
    .where(and(eq(visits.id, visitId), eq(visits.patientId, patientId)))
    .limit(1);
  if (!visit)
    throw badRequest(
      `Visit ${visitId} does not belong to patient ${patientId}`,
    );
}

export const filesRouter = router({
  // A patient's files, newest first, each with a view link that expires after an hour.
  // Refetch rather than storing the links.
  listByPatientId: protectedProcedure
    .input(z.object({ patientId: z.number().int() }))
    .query(async ({ input }) => {
      const rows = await db
        .select()
        .from(files)
        .where(
          and(eq(files.patientId, input.patientId), eq(files.isDeleted, false)),
        )
        .orderBy(desc(files.createdAt));
      return Promise.all(
        rows.map(async (file) => ({
          ...file,
          fileUrl: await fileStorage.getViewUrl(
            file.s3Key,
            file.fileName,
            file.contentType,
          ),
        })),
      );
    }),

  // Files uploaded from a dental consultation, newest first.
  listByVisitId: protectedProcedure
    .input(z.object({ visitId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const rows = await db
        .select({
          id: files.id,
          patientId: files.patientId,
          s3Key: files.s3Key,
          contentType: files.contentType,
          fileName: files.fileName,
          description: files.description,
          isDeleted: files.isDeleted,
          createdAt: files.createdAt,
        })
        .from(dentalAttachments)
        .innerJoin(files, eq(files.id, dentalAttachments.fileId))
        .where(
          and(
            eq(dentalAttachments.visitId, input.visitId),
            eq(files.isDeleted, false),
          ),
        )
        .orderBy(desc(files.createdAt));
      return Promise.all(
        rows.map(async (file) => ({
          ...file,
          fileUrl: await fileStorage.getViewUrl(
            file.s3Key,
            file.fileName,
            file.contentType,
          ),
        })),
      );
    }),

  // Step 1 of an upload: checks the file, then returns a presigned POST. The browser POSTs a
  // form with every entry of `fields` followed by the file to `url`, then calls confirmUpload
  // with `key`. S3 rejects the upload if the file is empty, too large or a different type.
  createUploadUrl: protectedProcedure
    .input(
      z
        .object({
          patientId: z.number().int(),
          fileName: z.string().trim().min(1, "No name provided"),
          contentType: z.string(),
          size: z.number().int(),
          visitId: z.number().int().positive().optional(),
        })
        .superRefine((input, ctx) => {
          const error = getFileError(input.size, input.contentType);
          if (error) {
            ctx.addIssue({
              code: "custom",
              message: `${input.fileName} - ${error}`,
            });
          }
        }),
    )
    .mutation(async ({ input }) => {
      if (input.visitId !== undefined) {
        await assertVisitBelongsToPatient(input.visitId, input.patientId);
      }
      const [patient] = await db
        .select({ id: patients.id })
        .from(patients)
        .where(eq(patients.id, input.patientId))
        .limit(1);
      if (!patient) throw badRequest(`Invalid patient ${input.patientId}`);

      return fileStorage.createUploadPost(input.patientId, input.contentType);
    }),

  // Step 2 of an upload: records the file once the browser has uploaded it. Returns its id.
  confirmUpload: protectedProcedure
    .input(
      z
        .object({
          patientId: z.number().int(),
          // Only keys createUploadUrl issues.
          key: z
            .string()
            .regex(
              /^patients\/\d+\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
            ),
          fileName: z.string().trim().min(1),
          description: z.string().default(""),
          visitId: z.number().int().positive().optional(),
        })
        .superRefine((input, ctx) => {
          // A client can't claim another patient's upload.
          if (!input.key.startsWith(patientKeyPrefix(input.patientId))) {
            ctx.addIssue({ code: "custom", message: "Invalid upload key" });
          }
        }),
    )
    .mutation(async ({ input }) => {
      if (input.visitId !== undefined) {
        await assertVisitBelongsToPatient(input.visitId, input.patientId);
      }
      const uploaded = await fileStorage.getObjectInfo(input.key);
      if (!uploaded)
        throw badRequest(`${input.fileName} - File was not uploaded`);
      // S3 already enforced these limits on upload; this is a safety net.
      const error = getFileError(uploaded.size, uploaded.contentType);
      if (error) {
        // It can never be recorded, so remove it.
        await fileStorage.delete(input.key).catch(() => {});
        throw badRequest(`${input.fileName} - ${error}`);
      }

      try {
        return await db.transaction(async (tx) => {
          const [recorded] = await tx
            .insert(files)
            .values({
              patientId: input.patientId,
              s3Key: input.key,
              // Checked by getFileError above.
              contentType: uploaded.contentType!,
              fileName: input.fileName,
              description: input.description,
            })
            // A retried confirm keeps the first attempt's row and returns it: setting the key to
            // itself changes nothing but, unlike DO NOTHING, makes RETURNING give the existing row.
            .onConflictDoUpdate({
              target: files.s3Key,
              set: { s3Key: sql`excluded.s3_key` },
            })
            .returning({ id: files.id });

          if (input.visitId !== undefined) {
            await tx
              .insert(dentalAttachments)
              .values({ visitId: input.visitId, fileId: recorded.id })
              .onConflictDoNothing();
          }
          return recorded;
        });
      } catch (error) {
        // The object is already in S3 but nothing points at it, so remove it
        // instead of leaving an orphan. Deleting is best-effort: the insert
        // error must still reach the caller.
        console.error(
          `Failed to record uploaded file ${input.key}; deleting the orphaned object.`,
          error,
        );
        await fileStorage
          .delete(input.key)
          .catch((deleteError) =>
            console.error(
              `Failed to delete orphaned upload ${input.key}:`,
              deleteError,
            ),
          );
        throw error;
      }
    }),

  // Rename a file or change its description. The S3 object is untouched; view links
  // pick up the new name.
  update: protectedProcedure
    .input(
      z
        .object({
          id: z.number().int(),
          fileName: z.string().trim().min(1).optional(),
          description: z.string().optional(),
        })
        .refine(
          (d) => d.fileName !== undefined || d.description !== undefined,
          {
            message: "Provide a fileName or description to update",
          },
        ),
    )
    .mutation(async ({ input: { id, ...changes } }) => {
      const [row] = await db
        .update(files)
        .set(changes)
        .where(eq(files.id, id))
        .returning({ id: files.id });
      throwIfMissing(row, id);
    }),

  // Soft delete only: the row is hidden and the S3 object is kept.
  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input }) => {
      const [row] = await db
        .update(files)
        .set({ isDeleted: true })
        .where(eq(files.id, input.id))
        .returning({ id: files.id });
      throwIfMissing(row, input.id);
    }),
});
