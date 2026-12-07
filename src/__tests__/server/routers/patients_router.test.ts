// @vitest-environment node
//
// Integration tests for patient registration and face replacement against the
// local Postgres configured in .env: registration saves the patient, visit and
// vitals together, and hidden village codes are refused for new visits.
// Cloudinary and Rekognition are mocked.
// Prereqs: `supabase start` (or `pnpm seed:db`) so migrations are applied, and
// at least one login linked to public.users (`pnpm seed:users`).
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  afterEach,
  vi,
} from "vitest";
import { randomUUID } from "node:crypto";
import { eq, inArray, like } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { HIDDEN_VILLAGE_MESSAGE } from "@/server/utils/assignments";
import { db } from "@/db/drizzle";
import type { Context } from "@/server/context";
import {
  childVitals,
  patients,
  villageCodes,
  visits,
  vitals,
} from "@/db/schema";
import { getLinkedTestUser } from "./testUsers";

const mocks = vi.hoisted(() => ({
  uploadToCloudinary: vi.fn(),
  deleteFromCloudinary: vi.fn(),
  generateFaceprint: vi.fn(),
  deleteFaceprint: vi.fn(),
  openVisitFailure: { current: null as Error | null },
}));

vi.mock("@/server/utils/cloudinary", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/utils/cloudinary")>()),
  uploadToCloudinary: mocks.uploadToCloudinary,
  deleteFromCloudinary: mocks.deleteFromCloudinary,
}));

vi.mock("@/server/utils/facialRecognition", () => ({
  generateFaceprint: mocks.generateFaceprint,
  deleteFaceprint: mocks.deleteFaceprint,
  searchFaceprint: vi.fn(),
}));

// Lets a test make the visit insert fail inside the registration transaction.
vi.mock("@/server/utils/visits", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/server/utils/visits")>();
  return {
    openVisitForPatient: (
      ...args: Parameters<typeof actual.openVisitForPatient>
    ) => {
      if (mocks.openVisitFailure.current) {
        throw mocks.openVisitFailure.current;
      }
      return actual.openVisitForPatient(...args);
    },
  };
});

const NAME_PREFIX = "Patients router test";
const IMAGE = "data:image/jpeg;base64,AAAA";

function callerFor(authUserId: string) {
  return appRouter.createCaller({
    user: { id: authUserId },
  } as unknown as Context);
}

async function insertVillage(isVisible: boolean) {
  const [code] = await db
    .insert(villageCodes)
    .values({
      code: `PT-${randomUUID().slice(0, 8)}`,
      name: "Patients test village",
      colorHex: "#654321",
      isVisible,
    })
    .returning({ id: villageCodes.id });
  return code.id;
}

describe("patientsRouter registration (integration)", () => {
  let caller: ReturnType<typeof callerFor>;
  let visibleVillageId: number;
  let hiddenVillageId: number;

  function registration(villageCodeId: number, overrides = {}) {
    return {
      name: `${NAME_PREFIX} ${randomUUID()}`,
      identificationNumber: randomUUID(),
      gender: "female" as const,
      dateOfBirth: "1990-01-01",
      drugAllergy: "NKDA",
      hasPoorCard: false,
      hasBS2Card: false,
      hasSabaiCard: false,
      patientImage: IMAGE,
      contactNo: "",
      villageCodeId,
      ...overrides,
    };
  }

  async function testPatients() {
    return db
      .select()
      .from(patients)
      .where(like(patients.name, `${NAME_PREFIX}%`));
  }

  beforeAll(async () => {
    caller = callerFor((await getLinkedTestUser()).authUserId);
    visibleVillageId = await insertVillage(true);
    hiddenVillageId = await insertVillage(false);
  });

  afterEach(async () => {
    vi.clearAllMocks();
    mocks.openVisitFailure.current = null;
    const ids = (await testPatients()).map((patient) => patient.id);
    if (ids.length > 0) {
      // Vitals cascade with the visit.
      await db.delete(visits).where(inArray(visits.patientId, ids));
      await db.delete(patients).where(inArray(patients.id, ids));
    }
  });

  afterAll(async () => {
    await db
      .delete(villageCodes)
      .where(inArray(villageCodes.id, [visibleVillageId, hiddenVillageId]));
  });

  function mockUploads() {
    mocks.uploadToCloudinary.mockResolvedValue("image/upload/v1/test-upload");
    mocks.deleteFromCloudinary.mockResolvedValue(undefined);
    mocks.generateFaceprint.mockResolvedValue("test-face-id");
  }

  describe("create()", () => {
    it("saves the patient with a visit at the chosen village", async () => {
      mockUploads();

      const patient = await caller.patientsRouter.create(
        registration(visibleVillageId),
      );

      const patientVisits = await db
        .select()
        .from(visits)
        .where(eq(visits.patientId, patient.id));
      expect(patientVisits).toHaveLength(1);
      expect(patientVisits[0].villageCodeId).toBe(visibleVillageId);
      expect(mocks.deleteFromCloudinary).not.toHaveBeenCalled();
    });

    it("saves a child's vitals with the visit", async () => {
      mockUploads();

      const patient = await caller.patientsRouter.create(
        registration(visibleVillageId, {
          dateOfBirth: new Date(Date.now() - 5 * 365 * 86_400_000)
            .toISOString()
            .slice(0, 10),
          scoliosis: "normal",
          pallor: true,
        }),
      );

      const rows = await db
        .select({
          scoliosis: childVitals.scoliosis,
          pallor: childVitals.pallor,
        })
        .from(visits)
        .innerJoin(vitals, eq(vitals.visitId, visits.id))
        .innerJoin(childVitals, eq(childVitals.vitalId, vitals.id))
        .where(eq(visits.patientId, patient.id));
      expect(rows).toEqual([{ scoliosis: "normal", pallor: true }]);
    });

    it("refuses a hidden village before uploading anything", async () => {
      mockUploads();

      await expect(
        caller.patientsRouter.create(registration(hiddenVillageId)),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: HIDDEN_VILLAGE_MESSAGE,
      });

      expect(await testPatients()).toEqual([]);
      expect(mocks.uploadToCloudinary).not.toHaveBeenCalled();
      expect(mocks.generateFaceprint).not.toHaveBeenCalled();
    });

    it("saves no patient when the visit cannot be opened, and removes the uploads", async () => {
      mockUploads();
      vi.spyOn(console, "error").mockImplementation(() => {});
      mocks.openVisitFailure.current = new Error("connection reset");

      await expect(
        caller.patientsRouter.create(registration(visibleVillageId)),
      ).rejects.toThrow();

      // No patient is left without a visit.
      expect(await testPatients()).toEqual([]);
      expect(mocks.deleteFromCloudinary).toHaveBeenCalledWith(
        "image/upload/v1/test-upload",
      );
      expect(mocks.deleteFaceprint).toHaveBeenCalledWith("test-face-id");
    });
  });

  describe("updateFace()", () => {
    it("refuses opening a visit at a hidden village before uploading", async () => {
      mockUploads();
      const [patient] = await db
        .insert(patients)
        .values({
          name: `${NAME_PREFIX} ${randomUUID()}`,
          gender: "female",
          drugAllergy: "NKDA",
          dateOfBirth: new Date("1990-01-01"),
          hasPoorCard: false,
          hasBS2Card: false,
          hasSabaiCard: false,
          patientImagePublicId: "test/placeholder",
        })
        .returning();

      await expect(
        caller.patientsRouter.updateFace({
          id: patient.id,
          patientImage: IMAGE,
          villageCodeId: hiddenVillageId,
        }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: HIDDEN_VILLAGE_MESSAGE,
      });

      expect(mocks.uploadToCloudinary).not.toHaveBeenCalled();
      const patientVisits = await db
        .select()
        .from(visits)
        .where(eq(visits.patientId, patient.id));
      expect(patientVisits).toEqual([]);
    });
  });
});
