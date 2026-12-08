// @vitest-environment node
// Integration tests against the local Postgres in .env (`supabase start`).
// Node env because envVariables.ts only exposes DATABASE_URL server-side.
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  afterEach,
  vi,
} from "vitest";
import { eq, inArray } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { db } from "@/db/drizzle";
import type { Context } from "@/server/context";
import { getLinkedTestUser } from "./testUsers";
import {
  dental,
  dentalDiagnosis,
  files,
  visits,
  patients,
  villageCodes,
} from "@/db/schema";

// No S3 here: view links are faked from the key.
vi.mock("@/server/utils/s3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/utils/s3")>()),
  fileStorage: {
    getViewUrl: vi.fn(async (key: string) => `https://view.example/${key}`),
  },
}));

const SEED_PATIENT = {
  name: "Dental Test Patient",
  gender: "female",
  drugAllergy: "NKDA",
  dateOfBirth: new Date("2012-03-10"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "test/placeholder",
} as const;

const VILLAGE_CODE = {
  code: "DNTTEST",
  name: "Dental Test Village",
  colorHex: "#16A085",
};

// What the dental form sends when no history question is answered.
const BLANK_HISTORY = {
  previousDentalVisit: null,
  previousDentalTreatment: null,
  toothache: null,
  extraction: null,
  dentalTrauma: null,
  currentToothache: null,
  toothSensitivity: null,
  bleedingGums: null,
  brushingFrequency: null,
  fluorideToothpaste: null,
  sugarConsumption: null,
  otherDentalHistory: null,
};

// protectedProcedure requires a login linked to public.users; set up in beforeAll.
let caller: ReturnType<typeof appRouter.createCaller>;

/** Deletes a visit's dental records, diagnoses first to satisfy the FK. */
async function deleteDentalForVisit(visitId: number) {
  await db
    .delete(dentalDiagnosis)
    .where(
      inArray(
        dentalDiagnosis.dentalId,
        db
          .select({ id: dental.id })
          .from(dental)
          .where(eq(dental.visitId, visitId)),
      ),
    );
  await db.delete(dental).where(eq(dental.visitId, visitId));
}

const descriptions = (row: { diagnoses: { description: string }[] } | null) =>
  row?.diagnoses.map((d) => d.description);

describe("dentalRouter (integration)", () => {
  let villageCodeId: number;
  let patientId: number;
  let visitId: number;
  let otherPatientId: number;
  let photoId: number;
  let otherPatientsPhotoId: number;
  let deletedPhotoId: number;

  beforeAll(async () => {
    const { authUserId } = await getLinkedTestUser();
    caller = appRouter.createCaller({
      user: { id: authUserId },
    } as unknown as Context);

    [{ id: villageCodeId }] = await db
      .insert(villageCodes)
      .values(VILLAGE_CODE)
      .returning({ id: villageCodes.id });

    [{ id: patientId }] = await db
      .insert(patients)
      .values(SEED_PATIENT)
      .returning({ id: patients.id });

    [{ id: visitId }] = await db
      .insert(visits)
      .values({ patientId, villageCodeId })
      .returning({ id: visits.id });

    [{ id: otherPatientId }] = await db
      .insert(patients)
      .values({ ...SEED_PATIENT, name: "Dental Test Other Patient" })
      .returning({ id: patients.id });

    const photo = (owner: number, key: string, isDeleted = false) => ({
      patientId: owner,
      s3Key: `dental-test/${key}`,
      contentType: "image/jpeg",
      fileName: `${key}.jpg`,
      isDeleted,
    });
    [{ id: photoId }, { id: otherPatientsPhotoId }, { id: deletedPhotoId }] =
      await db
        .insert(files)
        .values([
          photo(patientId, "mouth"),
          photo(otherPatientId, "other-mouth"),
          photo(patientId, "deleted-mouth", true),
        ])
        .returning({ id: files.id });
  });

  afterEach(async () => {
    await deleteDentalForVisit(visitId);
  });

  afterAll(async () => {
    await deleteDentalForVisit(visitId);
    await db
      .delete(files)
      .where(
        inArray(files.id, [photoId, otherPatientsPhotoId, deletedPhotoId]),
      );
    await db.delete(visits).where(eq(visits.id, visitId));
    await db
      .delete(patients)
      .where(inArray(patients.id, [patientId, otherPatientId]));
    await db.delete(villageCodes).where(eq(villageCodes.id, villageCodeId));
  });

  describe("getByVisitId()", () => {
    it("returns null when the visit has no dental record", async () => {
      expect(await caller.dentalRouter.getByVisitId({ visitId })).toBeNull();
    });
  });

  describe("create()", () => {
    it("rejects a second record for the same visit and keeps the first", async () => {
      const first = await caller.dentalRouter.create({
        visitId,
        toothache: false,
        diagnoses: ["Caries"],
      });

      await expect(
        caller.dentalRouter.create({
          visitId,
          toothache: true,
          diagnoses: ["Gingivitis"],
        }),
      ).rejects.toMatchObject({ code: "CONFLICT" });

      const rows = await db
        .select({ id: dental.id })
        .from(dental)
        .where(eq(dental.visitId, visitId));
      expect(rows).toEqual([{ id: first.id }]);

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row).toMatchObject({ id: first.id, toothache: false });
      expect(descriptions(row)).toEqual(["Caries"]);
    });

    it("persists answered history fields and leaves unanswered ones NULL", async () => {
      await caller.dentalRouter.create({
        ...BLANK_HISTORY,
        visitId,
        previousDentalVisit: "unknown",
        toothache: true,
        bleedingGums: false,
        brushingFrequency: "more than twice a day",
        otherDentalHistory: "Braces",
      });

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row).toMatchObject({
        ...BLANK_HISTORY,
        visitId,
        previousDentalVisit: "unknown",
        toothache: true,
        bleedingGums: false,
        brushingFrequency: "more than twice a day",
        otherDentalHistory: "Braces",
      });
    });

    it("persists clinical examination findings", async () => {
      const examination = {
        facialSymmetry: "asymmetrical",
        facialSwelling: false,
        lymphadenopathy: "not assessed",
        mouthOpening: "limited",
        oralHygiene: "poor",
        plaque: "moderate",
        calculus: true,
        gingivalCondition: "bleeding",
        caries: "non-cavitated",
        missingTeeth: false,
        fracturedTeeth: true,
        mucosalLesions: null,
        malocclusion: "not suspected",
      } as const;
      await caller.dentalRouter.create({ visitId, ...examination });

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row).toMatchObject(examination);
    });

    it("persists remarks up to the varchar(255) limit", async () => {
      const remarks = "x".repeat(255);
      await caller.dentalRouter.create({ visitId, remarks });

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row?.remarks).toBe(remarks);
    });

    it("rejects remarks longer than 255 characters and saves nothing", async () => {
      await expect(
        caller.dentalRouter.create({ visitId, remarks: "x".repeat(256) }),
      ).rejects.toThrow();
      expect(await caller.dentalRouter.getByVisitId({ visitId })).toBeNull();
    });

    it("saves diagnoses in entry order, trimmed, linked to the record", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        diagnoses: ["  Caries on 36 ", "Gingivitis"],
      });
      expect(descriptions(created)).toEqual(["Caries on 36", "Gingivitis"]);
      created.diagnoses.forEach((d) => expect(d.dentalId).toBe(created.id));

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(descriptions(row)).toEqual(["Caries on 36", "Gingivitis"]);
    });

    it("returns an empty diagnoses list when none are given", async () => {
      const created = await caller.dentalRouter.create({ visitId });
      expect(created.diagnoses).toEqual([]);
    });

    it("rejects a blank diagnosis and saves nothing", async () => {
      await expect(
        caller.dentalRouter.create({ visitId, diagnoses: ["Caries", "  "] }),
      ).rejects.toThrow();
      expect(await caller.dentalRouter.getByVisitId({ visitId })).toBeNull();
    });

    it("persists treatment status, operator and free-text tooth numbers", async () => {
      const treatment = {
        fluorideStatus: "done",
        fluorideOperator: "Dr Lim",
        fluorideToothNumber: "Full mouth",
        sealantStatus: "not done",
        sealantOperator: null,
        sealantToothNumber: null,
        sdfStatus: "done",
        sdfOperator: "Dr Tan",
        sdfToothNumber: "36, 46 (distal)",
        scalingStatus: null,
        scalingOperator: null,
        scalingToothNumber: null,
      } as const;
      await caller.dentalRouter.create({ visitId, ...treatment });

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row).toMatchObject(treatment);
    });

    it("rejects values outside the column's enum", async () => {
      await expect(
        caller.dentalRouter.create({
          visitId,
          // @ts-expect-error -- deliberately invalid enum value
          brushingFrequency: "hourly",
        }),
      ).rejects.toThrow();
    });

    it("rejects text longer than the varchar(255) column", async () => {
      await expect(
        caller.dentalRouter.create({
          visitId,
          otherDentalHistory: "x".repeat(256),
        }),
      ).rejects.toThrow();
    });
  });

  describe("update()", () => {
    it("changes provided fields, clears nulls, and leaves omitted fields untouched", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        toothache: true,
        sugarConsumption: "high",
        otherDentalHistory: "Braces",
      });

      await caller.dentalRouter.update({
        id: created.id,
        toothache: false,
        otherDentalHistory: null,
      });

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row).toMatchObject({
        id: created.id,
        toothache: false,
        sugarConsumption: "high",
        otherDentalHistory: null,
      });
    });

    it("edits remarks, clears them with null, and keeps them when omitted", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        remarks: "Patient anxious",
      });

      const edited = await caller.dentalRouter.update({
        id: created.id,
        remarks: "Patient anxious; review in 6 months",
      });
      expect(edited.remarks).toBe("Patient anxious; review in 6 months");

      const untouched = await caller.dentalRouter.update({
        id: created.id,
        toothache: true,
      });
      expect(untouched.remarks).toBe("Patient anxious; review in 6 months");

      await caller.dentalRouter.update({ id: created.id, remarks: null });
      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row?.remarks).toBeNull();
    });

    it("replaces diagnoses when given and leaves them untouched when omitted", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        diagnoses: ["Caries on 36", "Gingivitis"],
      });

      const untouched = await caller.dentalRouter.update({
        id: created.id,
        toothache: true,
      });
      expect(descriptions(untouched)).toEqual(["Caries on 36", "Gingivitis"]);

      const replaced = await caller.dentalRouter.update({
        id: created.id,
        diagnoses: ["Gingivitis", "Calculus"],
      });
      expect(replaced).toMatchObject({ id: created.id, toothache: true });
      expect(descriptions(replaced)).toEqual(["Gingivitis", "Calculus"]);

      await caller.dentalRouter.update({ id: created.id, diagnoses: [] });
      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row?.diagnoses).toEqual([]);
      expect(
        await db
          .select()
          .from(dentalDiagnosis)
          .where(eq(dentalDiagnosis.dentalId, created.id)),
      ).toEqual([]);
    });

    it("throws NOT_FOUND for an unknown id", async () => {
      await expect(
        caller.dentalRouter.update({ id: 2_147_483_647, toothache: true }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await expect(
        caller.dentalRouter.update({ id: 2_147_483_647, diagnoses: ["x"] }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("mouth photo", () => {
    it("links the patient's photo and returns a view link for it", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        mouthPhotoFileId: photoId,
      });
      expect(created).toMatchObject({
        mouthPhotoFileId: photoId,
        mouthPhotoUrl: "https://view.example/dental-test/mouth",
      });

      const row = await caller.dentalRouter.getByVisitId({ visitId });
      expect(row?.mouthPhotoUrl).toBe("https://view.example/dental-test/mouth");
    });

    it("returns a null view link when there is no photo", async () => {
      const created = await caller.dentalRouter.create({ visitId });
      expect(created).toMatchObject({
        mouthPhotoFileId: null,
        mouthPhotoUrl: null,
      });
    });

    it("rejects another patient's file on create and update", async () => {
      await expect(
        caller.dentalRouter.create({
          visitId,
          mouthPhotoFileId: otherPatientsPhotoId,
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });

      const created = await caller.dentalRouter.create({ visitId });
      await expect(
        caller.dentalRouter.update({
          id: created.id,
          mouthPhotoFileId: otherPatientsPhotoId,
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("rejects a deleted file", async () => {
      await expect(
        caller.dentalRouter.create({
          visitId,
          mouthPhotoFileId: deletedPhotoId,
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("returns a null view link once the linked file is deleted", async () => {
      await caller.dentalRouter.create({ visitId, mouthPhotoFileId: photoId });
      await db
        .update(files)
        .set({ isDeleted: true })
        .where(eq(files.id, photoId));

      try {
        const row = await caller.dentalRouter.getByVisitId({ visitId });
        expect(row).toMatchObject({
          mouthPhotoFileId: photoId,
          mouthPhotoUrl: null,
        });
      } finally {
        await db
          .update(files)
          .set({ isDeleted: false })
          .where(eq(files.id, photoId));
      }
    });

    it("saves a record whose linked photo was deleted, resending the same photo", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        mouthPhotoFileId: photoId,
      });
      await db
        .update(files)
        .set({ isDeleted: true })
        .where(eq(files.id, photoId));

      try {
        const updated = await caller.dentalRouter.update({
          id: created.id,
          mouthPhotoFileId: photoId,
          toothache: true,
        });
        expect(updated).toMatchObject({
          mouthPhotoFileId: photoId,
          toothache: true,
        });
      } finally {
        await db
          .update(files)
          .set({ isDeleted: false })
          .where(eq(files.id, photoId));
      }
    });

    it("rejects switching to a deleted file on update", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        mouthPhotoFileId: photoId,
      });
      await expect(
        caller.dentalRouter.update({
          id: created.id,
          mouthPhotoFileId: deletedPhotoId,
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("can clear the photo on update", async () => {
      const created = await caller.dentalRouter.create({
        visitId,
        mouthPhotoFileId: photoId,
      });
      const updated = await caller.dentalRouter.update({
        id: created.id,
        mouthPhotoFileId: null,
      });
      expect(updated).toMatchObject({
        mouthPhotoFileId: null,
        mouthPhotoUrl: null,
      });
    });
  });
});
