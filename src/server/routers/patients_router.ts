import { z } from "zod";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
  getPatientWithImageUrl,
} from "@/server/utils/cloudinary";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { patients, genderValues, visits } from "@/db/schema/patients";
import { vitals, childVitals, puberty } from "@/db/schema/vitals";
import { villageCodes } from "@/db/schema/villageCodes";
import { TRPCError } from "@trpc/server";
import { dateOfBirthInput } from "@/server/schemas/patients";
import { eq, and, ne, desc, inArray, isNotNull } from "drizzle-orm";
import {
  generateFaceprint,
  searchFaceprint,
  deleteFaceprint,
} from "@/server/utils/facialRecognition";
import { dataUrlToFile } from "@/lib/utils/files";
import { calculateAge } from "@/lib/utils/patient";
import { PEDIATRIC_AGE_THRESHOLD } from "@/lib/constants/patients";
import { openVisitForPatient } from "@/server/utils/visits";
import { ALL_PUBERTY_ITEMS, refinePubertyAges } from "@/lib/constants/puberty";
import { throwNotFound } from "@/server/utils/dbErrors";
import { assertVillageCodeAssignable } from "@/server/utils/assignments";
import { blankToOmitted } from "@/lib/validation/text";

type ReplacementImage = {
  imageUpdate: {
    patientImagePublicId: string;
    rekognitionFaceId?: string;
  };
  previous: {
    patientImagePublicId: string;
    rekognitionFaceId: string | null;
  };
};

/**
 * Uploads a replacement photo and faceprint, or returns null when the patient
 * does not exist. `rekognitionFaceId` is omitted when the new photo could not
 * be indexed, so the previous faceprint stays in place.
 *
 * Call `deleteReplacedPatientAssets` only once the new ids are saved, so a
 * failed write keeps the old photo.
 */
async function uploadReplacementPatientImage(
  id: number,
  patientImage: string,
  fileName: string,
): Promise<ReplacementImage | null> {
  const [existing] = await db
    .select({
      patientImagePublicId: patients.patientImagePublicId,
      rekognitionFaceId: patients.rekognitionFaceId,
    })
    .from(patients)
    .where(eq(patients.id, id))
    .limit(1);

  if (!existing) {
    return null;
  }

  const imageFile = dataUrlToFile(patientImage, fileName);

  const [patientImagePublicId, rekognitionFaceId] = await Promise.all([
    uploadToCloudinary(imageFile),
    generateFaceprint(patientImage).catch((error) => {
      // An AWS outage must not fail the photo update.
      console.error(
        `Faceprint generation failed for patient ${id}; keeping the previous faceprint.`,
        error,
      );
      return undefined;
    }),
  ]);

  if (!rekognitionFaceId) {
    console.warn(
      `Faceprint not generated for patient ${id}; new photo is not searchable by face. Keeping previous faceprint.`,
    );
  }

  return {
    imageUpdate: {
      patientImagePublicId,
      ...(rekognitionFaceId ? { rekognitionFaceId } : {}),
    },
    previous: existing,
  };
}

/** Best-effort cleanup. Skips an asset another patient still references. */
async function deleteReplacedPatientAssets(
  id: number,
  previous: ReplacementImage["previous"],
  next: ReplacementImage["imageUpdate"],
) {
  if (
    previous.patientImagePublicId &&
    previous.patientImagePublicId !== next.patientImagePublicId
  ) {
    const [sharedImage] = await db
      .select({ id: patients.id })
      .from(patients)
      .where(
        and(
          ne(patients.id, id),
          eq(patients.patientImagePublicId, previous.patientImagePublicId),
        ),
      )
      .limit(1);
    if (!sharedImage) {
      await deleteFromCloudinary(previous.patientImagePublicId).catch((err) =>
        console.error("Failed to delete old patient image:", err),
      );
    }
  }

  if (
    next.rekognitionFaceId &&
    previous.rekognitionFaceId &&
    previous.rekognitionFaceId !== next.rekognitionFaceId
  ) {
    const [sharedFace] = await db
      .select({ id: patients.id })
      .from(patients)
      .where(
        and(
          ne(patients.id, id),
          eq(patients.rekognitionFaceId, previous.rekognitionFaceId),
        ),
      )
      .limit(1);
    if (!sharedFace) {
      await deleteFaceprint(previous.rekognitionFaceId);
    }
  }
}

const selectPatientFields = {
  id: patients.id,
  name: patients.name,
  identificationNumber: patients.identificationNumber,
  contactNo: patients.contactNo,
  gender: patients.gender,
  dateOfBirth: patients.dateOfBirth,
  hasPoorCard: patients.hasPoorCard,
  hasBS2Card: patients.hasBS2Card,
  drugAllergy: patients.drugAllergy,
  hasSabaiCard: patients.hasSabaiCard,
  patientImagePublicId: patients.patientImagePublicId,
  rekognitionFaceId: patients.rekognitionFaceId,
};

export const patientsRouter = router({
  // List all patients, along with village info from their most recent visit
  listWithLatestVisit: protectedProcedure.query(async () => {
    // DISTINCT ON keeps one row per patient, the latest by visit date
    const latestVisit = db
      .selectDistinctOn([visits.patientId], {
        patientId: visits.patientId,
        villageCodeId: visits.villageCodeId,
        date: visits.date,
      })
      .from(visits)
      .orderBy(visits.patientId, desc(visits.date))
      .as("latest_visit");

    const result = await db
      .select({
        ...selectPatientFields,
        villageCode: villageCodes.code,
        villageColorHex: villageCodes.colorHex,
        lastVisitDate: latestVisit.date,
      })
      .from(patients)
      .leftJoin(latestVisit, eq(latestVisit.patientId, patients.id))
      .leftJoin(villageCodes, eq(villageCodes.id, latestVisit.villageCodeId))
      // Most recent visit first; patients without a visit last.
      .orderBy(desc(isNotNull(latestVisit.date)), desc(latestVisit.date));

    return result.map(getPatientWithImageUrl);
  }),

  getById: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ input }) => {
      const [result] = await db
        .select(selectPatientFields)
        .from(patients)
        .where(eq(patients.id, input.id))
        .limit(1);

      return result ? getPatientWithImageUrl(result) : null;
    }),

  create: protectedProcedure
    .input(
      z
        .object({
          name: z.string().min(1),
          identificationNumber: z.string().max(255).optional(),
          gender: z.enum(genderValues),
          dateOfBirth: dateOfBirthInput,
          drugAllergy: z.string().min(1),
          hasPoorCard: z.boolean(),
          hasBS2Card: z.boolean(),
          hasSabaiCard: z.boolean(),
          patientImage: z.string(),
          contactNo: z.string(),
          // A blank selection coerces to 0, which the mutation rejects below.
          villageCodeId: z.coerce.number().int().optional(),
          scoliosis: z.enum(["normal", "abnormal"]).optional(),
          pallor: z.boolean().optional(),
          voiceChange: z.boolean().optional(),
          voiceChangeAge: z.number().int().positive().optional(),
          pubarche: z.boolean().optional(),
          pubarcheAge: z.number().int().positive().optional(),
          menarche: z.boolean().optional(),
          menarcheAge: z.number().int().positive().optional(),
          thelarche: z.boolean().optional(),
          thelarcheAge: z.number().int().positive().optional(),
        })
        .superRefine((data, ctx) =>
          refinePubertyAges(data, ctx, {
            gender: data.gender,
            ageRule: "requiresTrue",
            pairs: ALL_PUBERTY_ITEMS,
          }),
        ),
    )
    .mutation(async ({ input }) => {
      const {
        villageCodeId,
        scoliosis,
        pallor,
        voiceChange,
        voiceChangeAge,
        pubarche,
        pubarcheAge,
        menarche,
        menarcheAge,
        thelarche,
        thelarcheAge,
        dateOfBirth,
        ...patientData
      } = input;

      const pubertyData = {
        voiceChange,
        voiceChangeAge,
        pubarche,
        pubarcheAge,
        menarche,
        menarcheAge,
        thelarche,
        thelarcheAge,
      };
      const hasPuberty = ALL_PUBERTY_ITEMS.some(
        ({ flag }) => pubertyData[flag] !== undefined,
      );

      if (!villageCodeId) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Village code is required for patient registration",
        });
      }

      if (!input.patientImage) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Patient image is required for patient registration",
        });
      }

      // Checked before uploading, so a refused village costs no upload.
      await assertVillageCodeAssignable(db, villageCodeId);

      // Re-derive pediatric status server-side
      const isPediatric = calculateAge(dateOfBirth) < PEDIATRIC_AGE_THRESHOLD;

      const patientImage = dataUrlToFile(
        input.patientImage,
        `${input.name}.jpg`,
      );

      const [patientImagePublicId, rekognitionFaceId] = await Promise.all([
        uploadToCloudinary(patientImage),
        generateFaceprint(input.patientImage).catch((error) => {
          // Intake must not block on AWS; save the patient without a faceprint.
          console.error(
            "Faceprint generation failed during patient registration:",
            error,
          );
          return undefined;
        }),
      ]);

      const hasChildVitals =
        isPediatric &&
        (scoliosis !== undefined || pallor !== undefined || hasPuberty);

      // Patient, visit and vitals are saved together, so a failure never
      // leaves a patient without a visit.
      let newPatient;
      try {
        newPatient = await db.transaction(async (tx) => {
          const [patient] = await tx
            .insert(patients)
            .values({
              ...patientData,
              dateOfBirth,
              patientImagePublicId,
              rekognitionFaceId,
            })
            .returning();

          const newVisit = await openVisitForPatient(
            tx,
            patient.id,
            villageCodeId,
          );

          if (hasChildVitals) {
            const [vitalsRecord] = await tx
              .insert(vitals)
              .values({ visitId: newVisit.id })
              .returning();

            await tx
              .insert(childVitals)
              .values({ scoliosis, pallor, vitalId: vitalsRecord.id });

            if (hasPuberty) {
              await tx
                .insert(puberty)
                .values({ ...pubertyData, vitalId: vitalsRecord.id });
            }
          }

          return patient;
        });
      } catch (error) {
        // Nothing was saved, so the uploads belong to no one. Best effort.
        await Promise.all([
          deleteFromCloudinary(patientImagePublicId).catch((err) =>
            console.error("Failed to delete unused patient image:", err),
          ),
          rekognitionFaceId ? deleteFaceprint(rekognitionFaceId) : undefined,
        ]);
        throw error;
      }

      if (!rekognitionFaceId) {
        console.error(
          `Faceprint not generated for patient ${newPatient.id}; this patient is not searchable by face.`,
        );
      }

      return newPatient;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.coerce.number().int(),
        // A blank field is omitted so a partial update leaves the column alone.
        name: z.preprocess(blankToOmitted, z.string().optional()),
        identificationNumber: z.preprocess(
          blankToOmitted,
          z.string().optional(),
        ),
        contactNo: z.preprocess(blankToOmitted, z.string().optional()),
        gender: z.preprocess(blankToOmitted, z.enum(genderValues).optional()),
        dateOfBirth: z.preprocess(blankToOmitted, dateOfBirthInput.optional()),
        drugAllergy: z.preprocess(blankToOmitted, z.string().optional()),
        hasPoorCard: z.boolean().optional(),
        hasBS2Card: z.boolean().optional(),
        hasSabaiCard: z.boolean().optional(),
        patientImage: z.string().optional(),
      }),
    )
    .mutation(async ({ input }) => {
      const { id, patientImage, ...updateData } = input;

      if (updateData.identificationNumber !== undefined) {
        updateData.identificationNumber =
          updateData.identificationNumber.trim();
      }

      // Reject an identificationNumber that belongs to another patient.
      if (updateData.identificationNumber) {
        const [conflict] = await db
          .select({ id: patients.id })
          .from(patients)
          .where(
            and(
              eq(
                patients.identificationNumber,
                updateData.identificationNumber,
              ),
              ne(patients.id, id),
            ),
          )
          .limit(1);

        if (conflict) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Another patient already has this identification number.",
          });
        }
      }

      const uploaded = patientImage
        ? await uploadReplacementPatientImage(
            id,
            patientImage,
            `${input.name ?? id}.jpg`,
          )
        : null;

      const [result] = await db
        .update(patients)
        .set({ ...updateData, ...uploaded?.imageUpdate })
        .where(eq(patients.id, id))
        .returning();

      if (result && uploaded) {
        await deleteReplacedPatientAssets(
          id,
          uploaded.previous,
          uploaded.imageUpdate,
        );
      }

      return result ? getPatientWithImageUrl(result) : null;
    }),

  // Replace a patient's face photo with a newly captured picture and open a visit.
  // Used when facial recognition does not find a returning patient.
  updateFace: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        patientImage: z.string().min(1),
        villageCodeId: z.number().int(),
      }),
    )
    .mutation(async ({ input }) => {
      // Opens a visit, so the village must be one offered for new visits.
      await assertVillageCodeAssignable(db, input.villageCodeId);

      const uploaded = await uploadReplacementPatientImage(
        input.id,
        input.patientImage,
        `${input.id}.jpg`,
      );

      if (!uploaded) {
        throwNotFound("Patient not found.");
      }

      // This flow exists to make the patient recognisable by face, so a photo
      // that could not be indexed is rejected rather than saved.
      if (!uploaded.imageUpdate.rekognitionFaceId) {
        await deleteFromCloudinary(
          uploaded.imageUpdate.patientImagePublicId,
        ).catch((err) =>
          console.error("Failed to delete unused patient image:", err),
        );
        throw new TRPCError({
          code: "UNPROCESSABLE_CONTENT",
          message: "No face detected. Please retake the photo.",
        });
      }

      const saved = await db.transaction(async (tx) => {
        const [updatedPatient] = await tx
          .update(patients)
          .set(uploaded.imageUpdate)
          .where(eq(patients.id, input.id))
          .returning();

        if (!updatedPatient) {
          throwNotFound("Patient not found.");
        }

        const newVisit = await openVisitForPatient(
          tx,
          input.id,
          input.villageCodeId,
        );

        return {
          patient: getPatientWithImageUrl(updatedPatient),
          visit: newVisit,
        };
      });

      await deleteReplacedPatientAssets(
        input.id,
        uploaded.previous,
        uploaded.imageUpdate,
      );

      return saved;
    }),

  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input }) => {
      const [result] = await db
        .delete(patients)
        .where(eq(patients.id, input.id))
        .returning({ id: patients.id });

      return { success: !!result };
    }),

  // Patients whose faceprint matches the picture. A mutation even though it
  // only reads, because the base64 image is too large for a query's URL.
  searchPatientsByPicture: protectedProcedure
    .input(z.object({ picture: z.string() }))
    .mutation(async ({ input }) => {
      const matches = await searchFaceprint(input.picture);
      const faceIds = (matches ?? [])
        .map((match) => match.Face?.FaceId)
        .filter((id): id is string => typeof id === "string");

      if (faceIds.length === 0) {
        return [];
      }

      const matchingPatients = await db
        .select(selectPatientFields)
        .from(patients)
        .where(inArray(patients.rekognitionFaceId, faceIds));

      return matchingPatients.map(getPatientWithImageUrl);
    }),
});
