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
import { eq, and, ne, desc, asc, inArray, isNotNull } from "drizzle-orm";
import {
  generateFaceprint,
  searchFaceprint,
  deleteFaceprint,
} from "@/server/utils/facialRecognition";
import { dataUrlToFile } from "@/lib/utils/files";
import { calculateAge } from "@/lib/utils/patient";
import { PEDIATRIC_AGE_THRESHOLD } from "@/lib/constants/patients";
import { openVisitForPatient } from "@/server/utils/visits";
import {
  ALL_PUBERTY_ITEMS,
  PUBERTY_ITEMS_BY_GENDER,
  refinePubertyAges,
  type PubertyPayload,
} from "@/lib/constants/puberty";
import { throwNotFound } from "@/server/utils/dbErrors";
import { blankToNull, blankToOmitted } from "@/lib/validation/text";
import type { Gender } from "@/lib/constants/patients";

// Gender-scoped puberty milestones, derived from the shared table so the
// registration UI, request validation, and mappers cannot drift apart.
const ALL_PUBERTY_FIELDS = ALL_PUBERTY_ITEMS.map(({ flag }) => flag);

/** Registration screening columns joined off the patient's earliest visit. */
const registrationScreeningFields = {
  registrationRemarks: visits.registrationRemarks,
  scoliosis: childVitals.scoliosis,
  pallor: childVitals.pallor,
  voiceChange: puberty.voiceChange,
  voiceChangeAge: puberty.voiceChangeAge,
  pubarche: puberty.pubarche,
  pubarcheAge: puberty.pubarcheAge,
  menarche: puberty.menarche,
  menarcheAge: puberty.menarcheAge,
  thelarche: puberty.thelarche,
  thelarcheAge: puberty.thelarcheAge,
};

/**
 * Loads registration remarks and pediatric screening from the patient's
 * earliest visit (the one created at registration). Returns null when the
 * patient has no visits yet.
 */
async function getRegistrationScreening(patientId: number) {
  const [row] = await db
    .select({
      visitId: visits.id,
      vitalId: vitals.id,
      ...registrationScreeningFields,
    })
    .from(visits)
    .leftJoin(vitals, eq(vitals.visitId, visits.id))
    .leftJoin(childVitals, eq(childVitals.vitalId, vitals.id))
    .leftJoin(puberty, eq(puberty.vitalId, vitals.id))
    .where(eq(visits.patientId, patientId))
    .orderBy(asc(visits.date), asc(visits.id))
    .limit(1);

  return row ?? null;
}

type RegistrationScreeningInput = {
  registrationRemarks?: string | null;
  scoliosis?: "normal" | "abnormal";
  pallor?: boolean;
} & PubertyPayload;

/**
 * Writes registration remarks onto the earliest visit and upserts pediatric
 * screening (child vitals + puberty) onto that visit's vitals row. Mirrors the
 * create path so edit cannot store screening against a later check-in.
 */
async function saveRegistrationScreening(
  patientId: number,
  input: RegistrationScreeningInput,
  isPediatric: boolean,
  gender: Gender,
) {
  const {
    registrationRemarks,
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
  const hasPuberty = ALL_PUBERTY_FIELDS.some(
    (field) => pubertyData[field] !== undefined,
  );
  const hasChildVitals =
    isPediatric &&
    (scoliosis !== undefined || pallor !== undefined || hasPuberty);

  const [firstVisit] = await db
    .select({ id: visits.id })
    .from(visits)
    .where(eq(visits.patientId, patientId))
    .orderBy(asc(visits.date), asc(visits.id))
    .limit(1);

  if (!firstVisit) {
    return;
  }

  await db.transaction(async (tx) => {
    if (registrationRemarks !== undefined) {
      await tx
        .update(visits)
        .set({ registrationRemarks })
        .where(eq(visits.id, firstVisit.id));
    }

    if (!hasChildVitals) {
      return;
    }

    const [existingVital] = await tx
      .select({ id: vitals.id })
      .from(vitals)
      .where(eq(vitals.visitId, firstVisit.id))
      .limit(1);

    const vitalId =
      existingVital?.id ??
      (
        await tx
          .insert(vitals)
          .values({ visitId: firstVisit.id })
          .returning({ id: vitals.id })
      )[0].id;

    const childValues = {
      ...(scoliosis !== undefined ? { scoliosis } : {}),
      ...(pallor !== undefined ? { pallor } : {}),
    };

    if (Object.keys(childValues).length > 0) {
      const [existingChild] = await tx
        .select({ id: childVitals.id })
        .from(childVitals)
        .where(eq(childVitals.vitalId, vitalId))
        .limit(1);

      if (existingChild) {
        await tx
          .update(childVitals)
          .set(childValues)
          .where(eq(childVitals.vitalId, vitalId));
      } else {
        await tx.insert(childVitals).values({ ...childValues, vitalId });
      }
    }

    if (!hasPuberty) {
      return;
    }

    // Null opposite-gender milestones so a gender change cannot leave stale
    // screening answers on the registration visit.
    const oppositeGender: Gender = gender === "male" ? "female" : "male";
    const oppositeClears = Object.fromEntries(
      PUBERTY_ITEMS_BY_GENDER[oppositeGender].flatMap(({ flag, age }) => [
        [flag, null],
        [age, null],
      ]),
    );

    const pubertyValues = {
      ...oppositeClears,
      ...Object.fromEntries(
        Object.entries(pubertyData).filter(([, value]) => value !== undefined),
      ),
    };

    const [existingPuberty] = await tx
      .select({ id: puberty.id })
      .from(puberty)
      .where(eq(puberty.vitalId, vitalId))
      .limit(1);

    if (existingPuberty) {
      await tx
        .update(puberty)
        .set(pubertyValues)
        .where(eq(puberty.vitalId, vitalId));
    } else {
      await tx.insert(puberty).values({ ...pubertyValues, vitalId });
    }
  });
}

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
 * Uploads a replacement photo and faceprint. Returns null when the patient
 * does not exist. `rekognitionFaceId` is omitted when the new photo could not
 * be indexed, so the previous faceprint stays in place.
 *
 * Previous assets are not deleted here. Call `deleteReplacedPatientAssets`
 * only after the new ids have been saved, so a failed write keeps the old photo.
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

  const imageFile: File = dataUrlToFile(patientImage, fileName);

  const [patientImagePublicId, rekognitionFaceId] = await Promise.all([
    uploadToCloudinary(imageFile),
    generateFaceprint(patientImage).catch((error) => {
      // An AWS outage must not fail the photo update; keep the previous
      // faceprint so the patient stays searchable by face.
      console.error(
        `Faceprint generation failed for patient ${id}; keeping the previous faceprint.`,
        error,
      );
      return undefined;
    }),
  ]);

  // No faceprint means the new photo wasn't indexed; keep the old one so
  // the patient stays searchable by face.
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

/**
 * Common select fields for patient queries joined to their latest village, to
 * ensure consistency and reduce code duplication across procedures.
 */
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
      })
      .from(patients)
      .leftJoin(latestVisit, eq(latestVisit.patientId, patients.id))
      .leftJoin(villageCodes, eq(villageCodes.id, latestVisit.villageCodeId))
      // Patients with a visit first (isNotNull true sorts before false), then
      // most recent visit on top; visit-less patients sink to the bottom.
      .orderBy(desc(isNotNull(latestVisit.date)), desc(latestVisit.date));

    return result.map(getPatientWithImageUrl);
  }),

  // Get single patient by ID with village details and registration screening
  getById: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .query(async ({ input }) => {
      const [result] = await db
        .select(selectPatientFields)
        .from(patients)
        .where(eq(patients.id, input.id))
        .limit(1);

      if (!result) {
        return null;
      }

      const screening = await getRegistrationScreening(input.id);
      // Create patientImageUrl via map function based on patientImagePublicId and CLOUDINARY_URL
      return {
        ...getPatientWithImageUrl(result),
        registrationRemarks: screening?.registrationRemarks ?? null,
        scoliosis: screening?.scoliosis ?? null,
        pallor: screening?.pallor ?? null,
        voiceChange: screening?.voiceChange ?? null,
        voiceChangeAge: screening?.voiceChangeAge ?? null,
        pubarche: screening?.pubarche ?? null,
        pubarcheAge: screening?.pubarcheAge ?? null,
        menarche: screening?.menarche ?? null,
        menarcheAge: screening?.menarcheAge ?? null,
        thelarche: screening?.thelarche ?? null,
        thelarcheAge: screening?.thelarcheAge ?? null,
      };
    }),

  // Create new patient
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
          registrationRemarks: z.string().nullish().transform(blankToNull),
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
        registrationRemarks,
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
      const hasPuberty = ALL_PUBERTY_FIELDS.some(
        (field) => pubertyData[field] !== undefined,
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

      // Re-derive pediatric status server-side
      const isPediatric = calculateAge(dateOfBirth) < PEDIATRIC_AGE_THRESHOLD;

      const patientImage: File = dataUrlToFile(
        input.patientImage,
        `${input.name}.jpg`,
      );

      const [patientImagePublicId, rekognitionFaceId] = await Promise.all([
        uploadToCloudinary(patientImage),
        generateFaceprint(input.patientImage).catch((error) => {
          // Intake must not block on AWS: register the patient without a
          // faceprint and warn once the row exists.
          console.error(
            "Faceprint generation failed during patient registration:",
            error,
          );
          return undefined;
        }),
      ]);

      const newPatientInput = {
        ...patientData,
        dateOfBirth,
        patientImagePublicId,
        rekognitionFaceId,
      };

      const [newPatient] = await db
        .insert(patients)
        .values(newPatientInput)
        .returning();

      // Registration must not fail because AWS could not index the photo, but
      // a patient with no faceprint can never be found by face search. Log it
      // with the new id so the gap is observable (New Relic carries ctx).
      if (!rekognitionFaceId) {
        console.error(
          `Faceprint not generated for patient ${newPatient.id}; this patient is not searchable by face.`,
        );
      }

      // Automatically create the patient's first visit
      const newVisit = await openVisitForPatient(
        db,
        newPatient.id,
        villageCodeId,
        registrationRemarks,
      );

      // Only persist child vitals when the patient is actually pediatric
      // and at least one child field was provided.
      const hasChildVitals =
        isPediatric &&
        (scoliosis !== undefined || pallor !== undefined || hasPuberty);
      if (hasChildVitals) {
        await db.transaction(async (tx) => {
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
        });
      }

      return newPatient;
    }),

  // Update patient
  update: protectedProcedure
    .input(
      z
        .object({
          id: z.coerce.number().int(), // ID must be included for updates
          // A blank field is omitted so a partial update leaves the column alone.
          name: z.preprocess(blankToOmitted, z.string().optional()),
          identificationNumber: z.preprocess(
            blankToOmitted,
            z.string().optional(),
          ),
          contactNo: z.preprocess(blankToOmitted, z.string().optional()),
          gender: z.preprocess(blankToOmitted, z.enum(genderValues).optional()),
          dateOfBirth: z.preprocess(
            blankToOmitted,
            dateOfBirthInput.optional(),
          ),
          drugAllergy: z.preprocess(blankToOmitted, z.string().optional()),
          hasPoorCard: z.boolean().optional(),
          hasBS2Card: z.boolean().optional(),
          hasSabaiCard: z.boolean().optional(),
          patientImage: z.string().optional(),
          // Same registration screening fields as create. Omitted remarks leave
          // the visit column alone; blank/null clears it.
          registrationRemarks: z
            .string()
            .nullish()
            .transform((value) =>
              value === undefined ? undefined : blankToNull(value),
            ),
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
        id,
        patientImage,
        registrationRemarks,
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
        ...updateData
      } = input;

      if (updateData.identificationNumber !== undefined) {
        updateData.identificationNumber =
          updateData.identificationNumber.trim();
      }

      // Reject an identificationNumber that already belongs to a different
      // patient. This is the guard against creating duplicate IDs via updates.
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

      let uploaded: ReplacementImage | null = null;

      // Client sends a new base64 image (recapture)
      if (patientImage) {
        uploaded = await uploadReplacementPatientImage(
          id,
          patientImage,
          `${input.name ?? id}.jpg`,
        );
      }

      const [result] = await db
        .update(patients)
        .set({ ...updateData, ...uploaded?.imageUpdate })
        .where(eq(patients.id, id))
        .returning();

      if (!result) {
        return null;
      }

      if (uploaded) {
        await deleteReplacedPatientAssets(
          id,
          uploaded.previous,
          uploaded.imageUpdate,
        );
      }

      // Re-derive pediatric status from the saved DOB (post-update) so a DOB
      // correction decides whether child vitals are written.
      const isPediatric =
        calculateAge(result.dateOfBirth) < PEDIATRIC_AGE_THRESHOLD;

      await saveRegistrationScreening(
        id,
        {
          registrationRemarks,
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
        },
        isPediatric,
        result.gender,
      );

      const screening = await getRegistrationScreening(id);
      return {
        ...getPatientWithImageUrl(result),
        registrationRemarks: screening?.registrationRemarks ?? null,
        scoliosis: screening?.scoliosis ?? null,
        pallor: screening?.pallor ?? null,
        voiceChange: screening?.voiceChange ?? null,
        voiceChangeAge: screening?.voiceChangeAge ?? null,
        pubarche: screening?.pubarche ?? null,
        pubarcheAge: screening?.pubarcheAge ?? null,
        menarche: screening?.menarche ?? null,
        menarcheAge: screening?.menarcheAge ?? null,
        thelarche: screening?.thelarche ?? null,
        thelarcheAge: screening?.thelarcheAge ?? null,
      };
    }),

  // Replace a patient's face photo with a newly captured picture and open a visit.
  // Used when facial recognition does not find a returning patient.
  updateFace: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
        patientImage: z.string().min(1),
        villageCodeId: z.number().int(),
        registrationRemarks: z.string().nullish().transform(blankToNull),
      }),
    )
    .mutation(async ({ input }) => {
      const uploaded = await uploadReplacementPatientImage(
        input.id,
        input.patientImage,
        `${input.id}.jpg`,
      );

      if (!uploaded) {
        throwNotFound("Patient not found.");
      }

      // The point of this flow is to make the patient recognisable next time.
      // Without a new faceprint, saving the photo would report success while
      // face matching keeps failing, so reject and ask for a retake instead.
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
          input.registrationRemarks,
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

  // Delete patient
  delete: protectedProcedure
    .input(z.object({ id: z.number().int() }))
    .mutation(async ({ input }) => {
      const [result] = await db
        .delete(patients)
        .where(eq(patients.id, input.id))
        .returning({ id: patients.id });

      return { success: !!result };
    }),

  // searchPatientsByPicture uses AWS Rekognition to find matching patients based on a provided face image.
  // It returns an array of patients whose rekognitionFaceId matches any of the FaceIds found in the search results.
  // NOTE: Though this endpoint does not modify any data, it is a mutation because it receives a base64-encoded image as input, which can be large.
  searchPatientsByPicture: protectedProcedure
    .input(z.object({ picture: z.string() }))
    .mutation(async ({ input }) => {
      // Step 1: Search for faceprint matches using the provided picture.
      // Errors propagate to the client's error UI: an AWS outage must not
      // look like "no match", which would push staff toward a duplicate.
      const searchFaceprintResults = await searchFaceprint(input.picture);

      // If there are no matches, return an empty array
      if (!searchFaceprintResults || searchFaceprintResults.length === 0) {
        return [];
      }

      // get the FaceIds from the search results, filtering out any undefined values
      const faceIds = searchFaceprintResults
        .map((item) => item.Face?.FaceId)
        .filter((id): id is string => typeof id === "string"); // use Type Predicate to ensure TypeScript knows these are strings

      if (faceIds.length === 0) {
        return [];
      }

      // Step 2: Query the database for patients whose rekognitionFaceId matches any of the FaceIds found
      const matchingPatients = await db
        .select(selectPatientFields)
        .from(patients)
        .where(inArray(patients.rekognitionFaceId, faceIds));

      return matchingPatients.map(getPatientWithImageUrl);
    }),
});
