// @vitest-environment node
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { db } from "@/db/drizzle";
import type { Context } from "@/server/context";
import { getLinkedTestUser } from "./testUsers";
import {
  childVitals,
  puberty,
  vitals,
  visits,
  patients,
  villageCodes,
} from "@/db/schema";

const SEED_PATIENT = {
  name: "Child Vitals Flag Patient",
  gender: "female",
  drugAllergy: "NKDA",
  dateOfBirth: new Date("2014-04-01"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "test/placeholder",
} as const;

const VILLAGE_CODE = {
  code: "CHFTEST",
  name: "Child Flags Village",
  colorHex: "#16A085",
};

let caller: ReturnType<typeof appRouter.createCaller>;

describe("childVitalsRouter / pubertyRouter getByVisitId (integration)", () => {
  let villageCodeId: number;
  let patientId: number;
  let visitId: number;
  let vitalId: number;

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

    [{ id: vitalId }] = await db
      .insert(vitals)
      .values({ visitId, temperature: "38.0", systolic: 88, diastolic: 55 })
      .returning({ id: vitals.id });

    await db.insert(childVitals).values({
      vitalId,
      scoliosis: "abnormal",
      pallor: true,
    });

    await db.insert(puberty).values({
      vitalId,
      menarche: true,
      menarcheAge: 12,
      thelarche: false,
    });
  });

  afterAll(async () => {
    await db.delete(puberty).where(eq(puberty.vitalId, vitalId));
    await db.delete(childVitals).where(eq(childVitals.vitalId, vitalId));
    await db.delete(vitals).where(eq(vitals.id, vitalId));
    await db.delete(visits).where(eq(visits.id, visitId));
    await db.delete(patients).where(eq(patients.id, patientId));
    await db.delete(villageCodes).where(eq(villageCodes.id, villageCodeId));
  });

  it("returns child vitals for a visit", async () => {
    const row = await caller.childVitalsRouter.getByVisitId({ visitId });
    expect(row).toMatchObject({
      vitalId,
      scoliosis: "abnormal",
      pallor: true,
    });
  });

  it("returns puberty screening for a visit", async () => {
    const row = await caller.pubertyRouter.getByVisitId({ visitId });
    expect(row).toMatchObject({
      vitalId,
      menarche: true,
      menarcheAge: 12,
      thelarche: false,
    });
  });

  it("returns null when the visit has no child screening", async () => {
    expect(
      await caller.childVitalsRouter.getByVisitId({ visitId: 999_999_999 }),
    ).toBeNull();
    expect(
      await caller.pubertyRouter.getByVisitId({ visitId: 999_999_999 }),
    ).toBeNull();
  });
});
