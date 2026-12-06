// @vitest-environment node
// Integration tests against the local Postgres in .env (`supabase start`).
// Node env because envVariables.ts only exposes DATABASE_URL server-side.
import { randomUUID } from "node:crypto";
import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  afterEach,
  vi,
} from "vitest";
import { eq } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { db } from "@/db/drizzle";
import type { Context } from "@/server/context";
import { getLinkedTestUser } from "./testUsers";
import { files, patients } from "@/db/schema";
import { patientKeyPrefix } from "@/server/utils/s3";

// No S3 here: every key reads back as an uploaded JPEG.
vi.mock("@/server/utils/s3", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/utils/s3")>()),
  fileStorage: {
    getObjectInfo: vi.fn(async () => ({
      size: 100,
      contentType: "image/jpeg",
    })),
    delete: vi.fn(async () => {}),
  },
}));

const SEED_PATIENT = {
  name: "Files Test Patient",
  gender: "female",
  drugAllergy: "NKDA",
  dateOfBirth: new Date("2012-03-10"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "test/placeholder",
} as const;

// protectedProcedure requires a login linked to public.users; set up in beforeAll.
let caller: ReturnType<typeof appRouter.createCaller>;

describe("filesRouter (integration)", () => {
  let patientId: number;

  beforeAll(async () => {
    const { authUserId } = await getLinkedTestUser();
    caller = appRouter.createCaller({
      user: { id: authUserId },
    } as unknown as Context);

    [{ id: patientId }] = await db
      .insert(patients)
      .values(SEED_PATIENT)
      .returning({ id: patients.id });
  });

  afterEach(async () => {
    await db.delete(files).where(eq(files.patientId, patientId));
  });

  afterAll(async () => {
    await db.delete(files).where(eq(files.patientId, patientId));
    await db.delete(patients).where(eq(patients.id, patientId));
  });

  describe("confirmUpload()", () => {
    it("records the upload and returns its id", async () => {
      const key = `${patientKeyPrefix(patientId)}${randomUUID()}`;
      const { id } = await caller.filesRouter.confirmUpload({
        patientId,
        key,
        fileName: "mouth.jpg",
        description: "Mouth photo",
      });

      const [row] = await db.select().from(files).where(eq(files.id, id));
      expect(row).toMatchObject({
        patientId,
        s3Key: key,
        contentType: "image/jpeg",
        fileName: "mouth.jpg",
        description: "Mouth photo",
      });
    });

    it("keeps the first attempt's row and returns its id when confirmed twice", async () => {
      const key = `${patientKeyPrefix(patientId)}${randomUUID()}`;
      const first = await caller.filesRouter.confirmUpload({
        patientId,
        key,
        fileName: "first.jpg",
        description: "First attempt",
      });
      const second = await caller.filesRouter.confirmUpload({
        patientId,
        key,
        fileName: "second.jpg",
        description: "Second attempt",
      });

      expect(second.id).toBe(first.id);
      const rows = await db.select().from(files).where(eq(files.s3Key, key));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        id: first.id,
        fileName: "first.jpg",
        description: "First attempt",
      });
    });
  });
});
