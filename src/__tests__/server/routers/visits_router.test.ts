// @vitest-environment node
//
// Integration tests for the visits tRPC router against the local Postgres
// configured in .env: hidden village codes are refused for new visits but
// stay valid on existing ones, and deleting a visit with records is refused
// with a clear message.
// Prereqs: `supabase start` (or `pnpm seed:db`) so migrations are applied, and
// at least one login linked to public.users (`pnpm seed:users`).
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { VISIT_IN_USE_MESSAGE } from "@/server/routers/visits_router";
import { HIDDEN_VILLAGE_MESSAGE } from "@/server/utils/assignments";
import { db } from "@/db/drizzle";
import type { Context } from "@/server/context";
import { consults, patients, villageCodes, visits } from "@/db/schema";
import { getLinkedTestUser } from "./testUsers";

const SEED_PATIENT = {
  name: "Visits Router Test Patient",
  gender: "female",
  drugAllergy: "NKDA",
  dateOfBirth: new Date("1990-01-01"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "test/placeholder",
} as const;

function callerFor(authUserId: string) {
  return appRouter.createCaller({
    user: { id: authUserId },
  } as unknown as Context);
}

async function insertVillage(isVisible: boolean) {
  const [code] = await db
    .insert(villageCodes)
    .values({
      code: `VT-${randomUUID().slice(0, 8)}`,
      name: `Visits test ${isVisible ? "shown" : "hidden"}`,
      colorHex: "#123456",
      isVisible,
    })
    .returning({ id: villageCodes.id });
  return code.id;
}

describe("visitsRouter (integration)", () => {
  let userId: string;
  let caller: ReturnType<typeof callerFor>;
  let visibleVillageId: number;
  let otherVisibleVillageId: number;
  let hiddenVillageId: number;
  let patientId: number;

  async function visitIds() {
    const rows = await db
      .select({ id: visits.id })
      .from(visits)
      .where(eq(visits.patientId, patientId));
    return rows.map((row) => row.id);
  }

  beforeAll(async () => {
    const user = await getLinkedTestUser();
    userId = user.userId;
    caller = callerFor(user.authUserId);

    visibleVillageId = await insertVillage(true);
    otherVisibleVillageId = await insertVillage(true);
    hiddenVillageId = await insertVillage(false);

    [{ id: patientId }] = await db
      .insert(patients)
      .values(SEED_PATIENT)
      .returning({ id: patients.id });
  });

  afterEach(async () => {
    const ids = await visitIds();
    if (ids.length === 0) return;
    await db.delete(consults).where(inArray(consults.visitId, ids));
    await db.delete(visits).where(inArray(visits.id, ids));
  });

  afterAll(async () => {
    await db.delete(patients).where(eq(patients.id, patientId));
    await db
      .delete(villageCodes)
      .where(
        inArray(villageCodes.id, [
          visibleVillageId,
          otherVisibleVillageId,
          hiddenVillageId,
        ]),
      );
  });

  describe("create()", () => {
    it("opens a visit at a visible village", async () => {
      const visit = await caller.visitsRouter.create({
        patientId,
        villageCodeId: visibleVillageId,
      });
      expect(visit).toMatchObject({
        patientId,
        villageCodeId: visibleVillageId,
      });
    });

    it("refuses a hidden village and saves nothing", async () => {
      await expect(
        caller.visitsRouter.create({
          patientId,
          villageCodeId: hiddenVillageId,
        }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: HIDDEN_VILLAGE_MESSAGE,
      });
      expect(await visitIds()).toEqual([]);
    });

    it("refuses a village that does not exist", async () => {
      await expect(
        caller.visitsRouter.create({ patientId, villageCodeId: -1 }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("update()", () => {
    async function visitAtHiddenVillage() {
      // Recorded before the village was hidden.
      const [visit] = await db
        .insert(visits)
        .values({ patientId, villageCodeId: hiddenVillageId })
        .returning();
      return visit;
    }

    it("keeps a visit at a now-hidden village editable", async () => {
      const visit = await visitAtHiddenVillage();
      const date = new Date("2026-01-02T03:04:05Z");

      const updated = await caller.visitsRouter.update({
        id: visit.id,
        villageCodeId: hiddenVillageId,
        date,
      });

      expect(updated).toMatchObject({ villageCodeId: hiddenVillageId, date });
    });

    it("allows moving it to a visible village", async () => {
      const visit = await visitAtHiddenVillage();

      const updated = await caller.visitsRouter.update({
        id: visit.id,
        villageCodeId: visibleVillageId,
      });

      expect(updated?.villageCodeId).toBe(visibleVillageId);
    });

    it("refuses moving a visit to a hidden village", async () => {
      const visit = await caller.visitsRouter.create({
        patientId,
        villageCodeId: visibleVillageId,
      });

      await expect(
        caller.visitsRouter.update({
          id: visit.id,
          villageCodeId: hiddenVillageId,
        }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: HIDDEN_VILLAGE_MESSAGE,
      });

      const [row] = await db
        .select()
        .from(visits)
        .where(eq(visits.id, visit.id));
      expect(row.villageCodeId).toBe(visibleVillageId);
    });

    it("moves between visible villages", async () => {
      const visit = await caller.visitsRouter.create({
        patientId,
        villageCodeId: visibleVillageId,
      });

      const updated = await caller.visitsRouter.update({
        id: visit.id,
        villageCodeId: otherVisibleVillageId,
      });

      expect(updated?.villageCodeId).toBe(otherVisibleVillageId);
    });
  });

  describe("delete()", () => {
    it("deletes a visit with no records", async () => {
      const visit = await caller.visitsRouter.create({
        patientId,
        villageCodeId: visibleVillageId,
      });

      expect(await caller.visitsRouter.delete({ id: visit.id })).toEqual({
        success: true,
      });
      expect(await visitIds()).toEqual([]);
    });

    it("refuses a visit with a consult, with a clear message", async () => {
      const visit = await caller.visitsRouter.create({
        patientId,
        villageCodeId: visibleVillageId,
      });
      await db.insert(consults).values({ doctorId: userId, visitId: visit.id });

      await expect(
        caller.visitsRouter.delete({ id: visit.id }),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: VISIT_IN_USE_MESSAGE,
      });
      expect(await visitIds()).toEqual([visit.id]);
    });
  });
});
