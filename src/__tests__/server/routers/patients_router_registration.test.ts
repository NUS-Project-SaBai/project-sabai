// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { db } from "@/db/drizzle";
import type { Context } from "@/server/context";
import { getLinkedTestUser } from "./testUsers";
import {
  childVitals,
  patients,
  puberty,
  villageCodes,
  visits,
  vitals,
} from "@/db/schema";

const SEED_PATIENT = {
  name: "Edit Screening Patient",
  gender: "male" as const,
  drugAllergy: "NKDA",
  dateOfBirth: new Date("2014-04-01"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "test/edit-screening",
  contactNo: "0811111111",
};

const VILLAGE_CODE = {
  code: "EDITSCR",
  name: "Edit Screening Village",
  colorHex: "#1ABC9C",
};

let caller: ReturnType<typeof appRouter.createCaller>;
let villageCodeId: number;
let patientId: number;
let visitId: number;
let vitalId: number;

describe("patientsRouter registration screening on getById/update", () => {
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
      .values({
        patientId,
        villageCodeId,
        registrationRemarks: "initial note",
      })
      .returning({ id: visits.id });

    [{ id: vitalId }] = await db
      .insert(vitals)
      .values({ visitId })
      .returning({ id: vitals.id });

    await db.insert(childVitals).values({
      vitalId,
      scoliosis: "normal",
      pallor: false,
    });

    await db.insert(puberty).values({
      vitalId,
      voiceChange: false,
      pubarche: true,
      pubarcheAge: 10,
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

  it("returns registration remarks and child screening on getById", async () => {
    const found = await caller.patientsRouter.getById({ id: patientId });
    expect(found).toMatchObject({
      id: patientId,
      registrationRemarks: "initial note",
      scoliosis: "normal",
      pallor: false,
      voiceChange: false,
      pubarche: true,
      pubarcheAge: 10,
    });
  });

  it("updates registration remarks and pediatric screening on the first visit", async () => {
    const updated = await caller.patientsRouter.update({
      id: patientId,
      name: "Edit Screening Patient",
      contactNo: "0811111111",
      gender: "male",
      drugAllergy: "NKDA",
      dateOfBirth: "2014-04-01",
      hasPoorCard: false,
      hasBS2Card: false,
      hasSabaiCard: false,
      registrationRemarks: "corrected note",
      scoliosis: "abnormal",
      pallor: true,
      voiceChange: true,
      voiceChangeAge: 12,
      pubarche: false,
    });

    expect(updated).toMatchObject({
      registrationRemarks: "corrected note",
      scoliosis: "abnormal",
      pallor: true,
      voiceChange: true,
      voiceChangeAge: 12,
      pubarche: false,
    });

    const [visit] = await db
      .select({ registrationRemarks: visits.registrationRemarks })
      .from(visits)
      .where(eq(visits.id, visitId));
    expect(visit.registrationRemarks).toBe("corrected note");

    const [child] = await db
      .select({
        scoliosis: childVitals.scoliosis,
        pallor: childVitals.pallor,
      })
      .from(childVitals)
      .where(eq(childVitals.vitalId, vitalId));
    expect(child).toEqual({ scoliosis: "abnormal", pallor: true });

    const [pubertyRow] = await db
      .select({
        voiceChange: puberty.voiceChange,
        voiceChangeAge: puberty.voiceChangeAge,
        pubarche: puberty.pubarche,
        pubarcheAge: puberty.pubarcheAge,
      })
      .from(puberty)
      .where(eq(puberty.vitalId, vitalId));
    expect(pubertyRow).toMatchObject({
      voiceChange: true,
      voiceChangeAge: 12,
      pubarche: false,
    });
  });

  it("allows updating a patient when another patient already has the same identification number", async () => {
    const sharedId = "SHARED-ID-EDIT";
    const [{ id: otherPatientId }] = await db
      .insert(patients)
      .values({
        ...SEED_PATIENT,
        name: "Other Shared Id Patient",
        identificationNumber: sharedId,
        patientImagePublicId: "test/edit-screening-other",
      })
      .returning({ id: patients.id });

    try {
      const updated = await caller.patientsRouter.update({
        id: patientId,
        name: "Edit Screening Patient",
        identificationNumber: sharedId,
        contactNo: "0811111111",
        gender: "male",
        drugAllergy: "NKDA",
        dateOfBirth: "2014-04-01",
        hasPoorCard: false,
        hasBS2Card: false,
        hasSabaiCard: false,
      });

      expect(updated).toMatchObject({
        id: patientId,
        identificationNumber: sharedId,
      });
    } finally {
      await db.delete(patients).where(eq(patients.id, otherPatientId));
    }
  });

  it("allows updating a patient without an identification number", async () => {
    const updated = await caller.patientsRouter.update({
      id: patientId,
      name: "Edit Screening Patient",
      contactNo: "0811111111",
      gender: "male",
      drugAllergy: "NKDA",
      dateOfBirth: "2014-04-01",
      hasPoorCard: false,
      hasBS2Card: false,
      hasSabaiCard: false,
    });

    expect(updated).toMatchObject({ id: patientId });
  });
});
