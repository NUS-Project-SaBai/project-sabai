// @vitest-environment node
//
// Integration tests for the referral tRPC router. These run against the
// Postgres instance configured in .env so the joins, enum handling, and FK
// constraints are exercised for real
// Prereqs: `supabase start` (or `pnpm seed:db`) so migrations are applied, and at least one login linked to public.users (`pnpm seed:users`).
//
// Runs in the node environment (not jsdom) because src/lib/envVariables.ts
// switches on `typeof window` and only exposes DATABASE_URL server-side.
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { eq } from "drizzle-orm";
import { appRouter } from "@/server/routers/_app";
import { db } from "@/db/drizzle";
import serverEnv from "@/lib/envVariables";
import type { Context } from "@/server/context";
import {
  referrals,
  consults,
  visits,
  patients,
  villageCodes,
  referralPartners,
  diagnosis,
  users,
  referralRuns,
} from "@/db/schema";
import { PG_INTEGER_MAX } from "@/lib/constants/postgres";
import { getLinkedTestUser } from "./testUsers";

// Fixture inserted into Postgres for the FK chain (not mocks).
const SEED_PATIENT = {
  name: "Referral Test Patient",
  gender: "female",
  drugAllergy: "NKDA", // NKDA stands for "No Known Drug Allergies"
  dateOfBirth: new Date("1990-01-01"),
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
  patientImagePublicId: "test/placeholder",
} as const;

const VILLAGE_CODE = {
  code: "SATBB",
  name: "SATBB Village",
  colorHex: "#C0392B",
};

// A second village the seed patient is seen at after the referral visit.
const LATER_VILLAGE_CODE = {
  code: "SATBL",
  name: "SATBL Village",
  colorHex: "#2E86C1",
};

// Far-future date, so the test run never clashes with runs made by hand in
// local dev. Before 2099: the referral runs tests delete and list every run
// from 2099 on, and the two files can run at the same time.
const RUN_DATE = "2098-02-01";

const EXPECTED_IMAGE_URL = `${serverEnv.CLOUDINARY_URL_PREFIX}/${SEED_PATIENT.patientImagePublicId}`;

// protectedProcedure reads only ctx.user and looks up ctx.appUser itself, so a
// minimal context is enough, but authUserId must be linked to a public.users
// row (see getLinkedTestUser) or the call fails with FORBIDDEN.
function callerFor(authUserId: string) {
  return appRouter.createCaller({
    user: { id: authUserId },
  } as unknown as Context);
}

describe("referralRouter (integration)", () => {
  let userId: string;
  let authUserId: string;
  let villageCodeId: number;
  let patientId: number;
  let visitId: number;
  let consultId: number;
  let caller: ReturnType<typeof callerFor>;

  beforeAll(async () => {
    // A consult FK-references public.users; reuse an existing seeded user.
    ({ userId, authUserId } = await getLinkedTestUser());

    [{ id: villageCodeId }] = await db
      .insert(villageCodes)
      .values({
        code: VILLAGE_CODE.code,
        name: VILLAGE_CODE.name,
        colorHex: VILLAGE_CODE.colorHex,
      })
      .returning({ id: villageCodes.id });

    [{ id: patientId }] = await db
      .insert(patients)
      .values(SEED_PATIENT)
      .returning({ id: patients.id });

    [{ id: visitId }] = await db
      .insert(visits)
      .values({ patientId, villageCodeId })
      .returning({ id: visits.id });

    [{ id: consultId }] = await db
      .insert(consults)
      .values({ doctorId: userId, visitId })
      .returning({ id: consults.id });

    caller = callerFor(authUserId);
  });

  // Each test creates its own referrals; wipe them so counts stay deterministic.
  afterEach(async () => {
    await db.delete(referrals).where(eq(referrals.consultId, consultId));
  });

  // Tear down the seed chain in FK-dependency order.
  afterAll(async () => {
    await db.delete(referrals).where(eq(referrals.consultId, consultId));
    await db.delete(referralRuns).where(eq(referralRuns.date, RUN_DATE));
    await db.delete(consults).where(eq(consults.id, consultId));
    await db.delete(visits).where(eq(visits.id, visitId));
    await db.delete(patients).where(eq(patients.id, patientId));
    await db.delete(villageCodes).where(eq(villageCodes.id, villageCodeId));
  });

  describe("create()", () => {
    // Calls create with only consultId and referredFor (no notes)
    it("defaults state to New and notes to null when omitted", async () => {
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Diagnostic",
      });
      expect(created.referralState).toBe("New");
      expect(created.referralNotes).toBeNull();
      expect(created.consultId).toBe(consultId);
    });

    // The standalone path must validate against the same category SSOT as the
    // consult-embedded path, not accept any non-empty string.
    it("rejects a referredFor outside the category enum", async () => {
      await expect(
        caller.referralRouter.create({
          consultId,
          // @ts-expect-error invalid category must be rejected by zod
          referredFor: "Cardiology",
        }),
      ).rejects.toThrow();
    });
  });

  describe("list()", () => {
    // Confirm that the joins actually resolve and returns the enriched fields (patientName, doctorId, etc.) rather than just the raw referrals table.
    it("enriches referrals via the patient/consult joins", async () => {
      await caller.referralRouter.create({
        consultId,
        referredFor: "Acute",
        referralNotes: "urgent",
      });
      const rows = await caller.referralRouter.list();
      const row = rows.find(
        (r) => r.source === "referral" && r.consultId === consultId,
      );
      expect(row).toBeDefined();
      expect(row!.patientId).toBe(patientId);
      expect(row!.patientName).toBe(SEED_PATIENT.name);
      expect(row!.doctorId).toBe(userId);
      expect(row!.referralNotes).toBe("urgent");
      expect(row!.source).toBe("referral");
    });

    it("includes patient photo and village code", async () => {
      // Given - a referral for the seed patient, seen at the seed village
      await caller.referralRouter.create({ consultId, referredFor: "Others" });
      // When
      const rows = await caller.referralRouter.list();
      // Then - the row carries the photo URL and the village id, code and colour
      const row = rows.find(
        (r) => r.source === "referral" && r.consultId === consultId,
      );
      expect(row).toBeDefined();
      expect(row!.patientImagePublicId).toBe(SEED_PATIENT.patientImagePublicId);
      expect(row!.patientImageUrl).toBe(EXPECTED_IMAGE_URL);
      expect(row!.villageCodeId).toBe(villageCodeId);
      expect(row!.villageCode).toBe(VILLAGE_CODE.code);
      expect(row!.villageColorHex).toBe(VILLAGE_CODE.colorHex);
    });

    it("returns newest referrals first", async () => {
      // Given - two referrals created one after the other
      const first = await caller.referralRouter.create({
        consultId,
        referredFor: "Acute",
      });
      const second = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      // When
      const rows = await caller.referralRouter.list();
      // Then - the later referral comes first
      const ids = rows
        .filter((r) => r.source === "referral" && r.consultId === consultId)
        .map((r) => r.id);
      expect(ids).toEqual([second.id, first.id]);
    });

    it("uses the village code of the referral's visit, not the latest visit", async () => {
      // Given - a referral, then a later visit for the same patient at another village
      await caller.referralRouter.create({ consultId, referredFor: "Others" });
      const [{ id: laterVillageCodeId }] = await db
        .insert(villageCodes)
        .values(LATER_VILLAGE_CODE)
        .returning({ id: villageCodes.id });
      const [{ id: laterVisitId }] = await db
        .insert(visits)
        .values({ patientId, villageCodeId: laterVillageCodeId })
        .returning({ id: visits.id });

      try {
        // When
        const rows = await caller.referralRouter.list();
        // Then - the referral keeps the village of the consult's visit
        const row = rows.find(
          (r) => r.source === "referral" && r.consultId === consultId,
        );
        expect(row!.villageCodeId).toBe(villageCodeId);
        expect(row!.villageCode).toBe(VILLAGE_CODE.code);
      } finally {
        await db.delete(visits).where(eq(visits.id, laterVisitId));
        await db
          .delete(villageCodes)
          .where(eq(villageCodes.id, laterVillageCodeId));
      }
    });

    it("includes dental referrals that asked for further care", async () => {
      const { dental } = await import("@/db/schema/dental");
      const [{ id: dentalId }] = await db
        .insert(dental)
        .values({
          visitId,
          referredFor: "not referred",
          referralPriority: "urgent",
          referralNotes: "Deep caries",
          recommendedFacility: "Provincial Dental Clinic",
          createdAt: new Date("2020-01-01T00:00:00Z"),
        })
        .returning({ id: dental.id });

      const [{ id: partnerId }] = await db
        .insert(referralPartners)
        .values({ name: "Actual Dental Referral Clinic" })
        .returning({ id: referralPartners.id });
      try {
        await db
          .update(dental)
          .set({ referredFor: "extraction" })
          .where(eq(dental.id, dentalId));
        const rows = await caller.referralRouter.list();
        const row = rows.find(
          (r) => r.source === "dental" && r.dentalId === dentalId,
        );
        expect(row).toMatchObject({
          source: "dental",
          referredFor: "Dental",
          referralSummary: "extraction · urgent",
          referralNotes: "Deep caries",
          recommendedFacility: "Provincial Dental Clinic",
          consultId: null,
          patientId,
          patientName: SEED_PATIENT.name,
          villageCode: VILLAGE_CODE.code,
        });
        const id = row!.id;
        await caller.referralRouter.updateState({ id, referralState: "Seen" });
        await caller.referralRouter.updateBooth({
          id,
          referredToId: partnerId,
          memberInChargeId: userId,
          guardiansContacted: "NotApplicable",
          classOfService: null,
          descriptionOfService: "Dental assessment",
        });
        await caller.referralRouter.updateParty({
          id,
          memberOnRunId: userId,
          presentAtReferralParty: true,
          referralOutcome: "Treatment scheduled",
          followUp: true,
          doctorsUpdated: true,
        });
        await caller.referralRouter.updateMoney({
          id,
          amountPaidUsd: "5.00",
          amountPaidRiels: null,
          memberWhoPaidId: userId,
        });
        await db
          .update(dental)
          .set({ referralNotes: "Revised notes" })
          .where(eq(dental.id, dentalId));
        expect(await caller.referralRouter.getById({ id })).toMatchObject({
          dentalId,
          referralState: "Seen",
          referralNotes: "Revised notes",
          descriptionOfService: "Dental assessment",
          referralOutcome: "Treatment scheduled",
          followUp: true,
          amountPaidUsd: "5.00",
        });
        const pdf = await caller.referralRouter.getDentalPdfData({
          id: dentalId,
        });
        expect(pdf.partner?.name).toBe("Actual Dental Referral Clinic");
        expect(pdf.referral).toMatchObject({
          createdAt: row!.createdAt,
          descriptionOfService: "Dental assessment",
          guardiansContacted: "NotApplicable",
        });
        expect(pdf.referral.createdAt.getUTCFullYear()).toBeGreaterThan(2020);
      } finally {
        await db.delete(referrals).where(eq(referrals.dentalId, dentalId));
        await db.delete(dental).where(eq(dental.id, dentalId));
        await db
          .delete(referralPartners)
          .where(eq(referralPartners.id, partnerId));
      }
    });

    it("omits dental records that were not referred", async () => {
      const { dental } = await import("@/db/schema/dental");
      const [{ id: dentalId }] = await db
        .insert(dental)
        .values({ visitId, referredFor: "not referred" })
        .returning({ id: dental.id });

      try {
        const rows = await caller.referralRouter.list();
        expect(
          rows.some((r) => r.source === "dental" && r.dentalId === dentalId),
        ).toBe(false);
      } finally {
        await db.delete(referrals).where(eq(referrals.dentalId, dentalId));
        await db.delete(dental).where(eq(dental.id, dentalId));
      }
    });
  });

  describe("getById()", () => {
    it("returns the enriched referral, or null when missing", async () => {
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      const found = await caller.referralRouter.getById({ id: created.id });
      expect(found).not.toBeNull();
      expect(found!.id).toBe(created.id);
      expect(found!.patientName).toBe(SEED_PATIENT.name);
      expect(found!.patientGender).toBe(SEED_PATIENT.gender);
      expect(found!.patientDateOfBirth).toEqual(SEED_PATIENT.dateOfBirth);
      expect(found!.patientContactNo).toBeNull();
      expect(found!.patientHasPoorCard).toBe(SEED_PATIENT.hasPoorCard);
      expect(found!.patientHasBS2Card).toBe(SEED_PATIENT.hasBS2Card);
      expect(found!.patientHasSabaiCard).toBe(SEED_PATIENT.hasSabaiCard);
      expect(found!.patientImageUrl).toBe(EXPECTED_IMAGE_URL);
      expect(found!.villageCodeId).toBe(villageCodeId);
      expect(found!.villageCode).toBe(VILLAGE_CODE.code);
      expect(found!.villageColorHex).toBe(VILLAGE_CODE.colorHex);

      expect(await caller.referralRouter.getById({ id: -1 })).toBeNull();
    });
  });

  describe("getPdfData()", () => {
    let partnerId: string;
    let doctorName: string;

    beforeAll(async () => {
      [{ id: partnerId }] = await db
        .insert(referralPartners)
        .values({ name: "PDF Test Hospital" })
        .returning({ id: referralPartners.id });
      [{ name: doctorName }] = await db
        .select({ name: users.name })
        .from(users)
        .where(eq(users.id, userId));
    });

    // Referrals are wiped by the outer afterEach first, so the partner is free.
    afterAll(async () => {
      await db.delete(diagnosis).where(eq(diagnosis.consultId, consultId));
      await db
        .delete(referralPartners)
        .where(eq(referralPartners.id, partnerId));
    });

    afterEach(async () => {
      await db.delete(diagnosis).where(eq(diagnosis.consultId, consultId));
    });

    it("returns the referral with its patient, consult, doctor, partner and village", async () => {
      // Given - a referral with booth details, sent to a partner
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Diagnostic",
        referralNotes: "Murmur heard",
      });
      await caller.referralRouter.updateBooth({
        id: created.id,
        referredToId: partnerId,
        memberInChargeId: null,
        guardiansContacted: "NotApplicable",
        classOfService: "ImagingDiagnostics",
        descriptionOfService: "Echocardiogram",
        patientSummaryFromScreening: "ស្រី ឈឺទ្រូង", // Khmer survives the round trip
      });
      // When
      const data = await caller.referralRouter.getPdfData({ id: created.id });
      // Then
      expect(data).toMatchObject({
        referral: {
          id: created.id,
          referredFor: "Diagnostic",
          referralNotes: "Murmur heard",
          guardiansContacted: "NotApplicable",
          classOfService: "ImagingDiagnostics",
          descriptionOfService: "Echocardiogram",
          patientSummaryFromScreening: "ស្រី ឈឺទ្រូង",
        },
        consult: { id: consultId },
        doctor: { name: doctorName },
        patient: {
          id: patientId,
          name: SEED_PATIENT.name,
          gender: SEED_PATIENT.gender,
          drugAllergy: SEED_PATIENT.drugAllergy,
        },
        village: { code: VILLAGE_CODE.code, name: VILLAGE_CODE.name },
        partner: { name: "PDF Test Hospital" },
        diagnoses: [],
      });
      expect(data.patient.dateOfBirth).toEqual(SEED_PATIENT.dateOfBirth);
    });

    it("returns a null partner when the referral has not been sent anywhere", async () => {
      // Given - a referral with no partner set
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Acute",
      });
      // When
      const data = await caller.referralRouter.getPdfData({ id: created.id });
      // Then - the left join still returns the referral
      expect(data.referral.id).toBe(created.id);
      expect(data.partner).toBeNull();
    });

    it("lists the consult's diagnoses in the order they were recorded", async () => {
      // Given - two diagnoses on the consult, one without a category
      await db.insert(diagnosis).values([
        { consultId, category: "Chronic", details: "Hypertension" },
        { consultId, category: null, details: "Headache" },
      ]);
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      // When
      const data = await caller.referralRouter.getPdfData({ id: created.id });
      // Then
      expect(data.diagnoses).toEqual([
        { category: "Chronic", details: "Hypertension" },
        { category: null, details: "Headache" },
      ]);
    });

    it("rejects a referral that does not exist", async () => {
      // When - the largest valid id, which no test referral reaches
      const query = caller.referralRouter.getPdfData({ id: PG_INTEGER_MAX });
      // Then
      await expect(query).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it.each([0, -1, PG_INTEGER_MAX + 1])(
      "rejects id %i before querying, as it cannot be a referral id",
      async (id) => {
        // When
        const query = caller.referralRouter.getPdfData({ id });
        // Then - a bad request, not a Postgres out-of-range error
        await expect(query).rejects.toMatchObject({ code: "BAD_REQUEST" });
      },
    );
  });

  describe("getByConsultId()", () => {
    // Create 2 referrals for same consult, then query by consutlId, verify that it returns both and that the consultId matches.
    it("returns every referral for the consult", async () => {
      await caller.referralRouter.create({ consultId, referredFor: "Acute" });
      await caller.referralRouter.create({ consultId, referredFor: "Chronic" });
      const rows = await caller.referralRouter.getByConsultId({ consultId });
      expect(rows).toHaveLength(2);
      expect(rows.every((r) => r.consultId === consultId)).toBe(true);
    });
  });

  describe("updateState()", () => {
    it("updates the state", async () => {
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      const updated = await caller.referralRouter.updateState({
        id: created.id,
        referralState: "Completed",
      });
      expect(updated.referralState).toBe("Completed");
    });

    // Confirm that zod rejects an invalid enum value, rather than passing it to the database.
    // This may not happen as they will be selecting from dropdown options, but it's a good safety check.
    it("rejects a state outside the enum", async () => {
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Others",
      });
      await expect(
        caller.referralRouter.updateState({
          id: created.id,
          // @ts-expect-error invalid enum value must be rejected by zod
          referralState: "Bogus value",
        }),
      ).rejects.toThrow();
    });

    it("rejects a referral that does not exist", async () => {
      // When - the status of a missing referral is updated
      const update = caller.referralRouter.updateState({
        id: -1,
        referralState: "Seen",
      });
      // Then - it fails with NOT_FOUND instead of silently succeeding
      await expect(update).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("updateBooth()", () => {
    let partnerId: string;

    beforeAll(async () => {
      [{ id: partnerId }] = await db
        .insert(referralPartners)
        .values({ name: "Booth Test Hospital" })
        .returning({ id: referralPartners.id });
    });

    // Referrals are wiped by the outer afterEach first, so the partner is free.
    afterAll(async () => {
      await db
        .delete(referralPartners)
        .where(eq(referralPartners.id, partnerId));
    });

    // A referral for a patient of the given age, plus a cleanup that removes
    // the whole patient/visit/consult chain it created.
    async function createReferralForDob(dateOfBirth: Date, name: string) {
      const [{ id: patientId }] = await db
        .insert(patients)
        .values({ ...SEED_PATIENT, name, dateOfBirth })
        .returning({ id: patients.id });
      const [{ id: visitId }] = await db
        .insert(visits)
        .values({ patientId, villageCodeId })
        .returning({ id: visits.id });
      const [{ id: consultId }] = await db
        .insert(consults)
        .values({ doctorId: userId, visitId })
        .returning({ id: consults.id });
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });

      return {
        id: created.id,
        async cleanup() {
          await db.delete(referrals).where(eq(referrals.id, created.id));
          await db.delete(consults).where(eq(consults.id, consultId));
          await db.delete(visits).where(eq(visits.id, visitId));
          await db.delete(patients).where(eq(patients.id, patientId));
        },
      };
    }

    it("saves the booth fields without touching other sections", async () => {
      // Given - an adult referral with a status and outcome already set
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      await caller.referralRouter.updateState({
        id: created.id,
        referralState: "Seen",
      });
      await caller.referralRouter.updateParty({
        id: created.id,
        memberOnRunId: null,
        presentAtReferralParty: false,
        referralOutcome: "Waiting on scan",
        followUp: false,
        doctorsUpdated: false,
      });
      // When - the booth section is saved
      const updated = await caller.referralRouter.updateBooth({
        id: created.id,
        referredToId: partnerId,
        memberInChargeId: userId,
        guardiansContacted: "NotApplicable",
        classOfService: "ImagingDiagnostics",
        descriptionOfService: "  X-ray of left arm  ",
        patientSummaryFromScreening: "Fell from a tree",
        remarksAtBooth: "Mother will attend",
      });
      // Then - the booth fields are saved (trimmed) and the rest is unchanged
      expect(updated).toMatchObject({
        referredToId: partnerId,
        memberInChargeId: userId,
        guardiansContacted: "NotApplicable",
        classOfService: "ImagingDiagnostics",
        descriptionOfService: "X-ray of left arm",
        patientSummaryFromScreening: "Fell from a tree",
        remarksAtBooth: "Mother will attend",
        referralState: "Seen",
        referralOutcome: "Waiting on scan",
      });
      // And - getById returns them for the booth form
      const found = await caller.referralRouter.getById({ id: created.id });
      expect(found).toMatchObject({
        referredToId: partnerId,
        memberInChargeId: userId,
        guardiansContacted: "NotApplicable",
        classOfService: "ImagingDiagnostics",
      });
    });

    it("lists the name of the partner a referral is sent to", async () => {
      // Given - one referral sent to a partner and one not sent anywhere
      const sent = await caller.referralRouter.create({
        consultId,
        referredFor: "Acute",
      });
      const unsent = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      await caller.referralRouter.updateBooth({
        id: sent.id,
        referredToId: partnerId,
        memberInChargeId: null,
        guardiansContacted: "NotApplicable",
        classOfService: null,
      });
      // When
      const rows = await caller.referralRouter.list();
      // Then - the sent one carries the partner's name, the other null
      expect(
        rows.find((r) => r.source === "referral" && r.id === sent.id)
          ?.referredToName,
      ).toBe("Booth Test Hospital");
      expect(
        rows.find((r) => r.source === "referral" && r.id === unsent.id)
          ?.referredToName,
      ).toBeNull();
    });

    it("clears fields sent as null or blank text", async () => {
      // Given - an adult referral with booth details saved
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      await caller.referralRouter.updateBooth({
        id: created.id,
        referredToId: partnerId,
        memberInChargeId: userId,
        guardiansContacted: "NotApplicable",
        classOfService: "ChronicManagement",
        descriptionOfService: "Diabetes follow-up",
        patientSummaryFromScreening: "High glucose",
        remarksAtBooth: "None",
      });
      // When - it is saved again with everything cleared
      const updated = await caller.referralRouter.updateBooth({
        id: created.id,
        referredToId: null,
        memberInChargeId: null,
        guardiansContacted: "NotApplicable",
        classOfService: null,
        descriptionOfService: "",
        patientSummaryFromScreening: "   ",
        remarksAtBooth: null,
      });
      // Then - every booth field is null (guardians stays NotApplicable for an adult)
      expect(updated).toMatchObject({
        referredToId: null,
        memberInChargeId: null,
        guardiansContacted: "NotApplicable",
        classOfService: null,
        descriptionOfService: null,
        patientSummaryFromScreening: null,
        remarksAtBooth: null,
      });
    });

    it.each(["Yes", "No", null] as const)(
      "rejects guardians contacted %j for an adult",
      async (guardiansContacted) => {
        // Given - an adult referral
        const created = await caller.referralRouter.create({
          consultId,
          referredFor: "Chronic",
        });

        // When - guardians are recorded even though the patient is an adult
        const update = caller.referralRouter.updateBooth({
          id: created.id,
          referredToId: null,
          memberInChargeId: null,
          guardiansContacted,
          classOfService: null,
        });

        // Then - the save is rejected instead of storing a contradictory value
        await expect(update).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: "Not applicable as the patient is an adult.",
        });
      },
    );

    it("accepts Yes/No and rejects NotApplicable for a minor", async () => {
      // Given - a referral for a patient who was 10 on the referral date
      const minor = await createReferralForDob(
        new Date("2015-01-01"),
        "Booth Minor",
      );

      try {
        // When - guardians are marked NotApplicable for the minor
        const invalid = caller.referralRouter.updateBooth({
          id: minor.id,
          referredToId: null,
          memberInChargeId: null,
          guardiansContacted: "NotApplicable",
          classOfService: null,
        });

        // Then - it is rejected
        await expect(invalid).rejects.toMatchObject({ code: "BAD_REQUEST" });

        // And - a real Yes/No answer is accepted
        const updated = await caller.referralRouter.updateBooth({
          id: minor.id,
          referredToId: null,
          memberInChargeId: null,
          guardiansContacted: "Yes",
          classOfService: null,
        });
        expect(updated.guardiansContacted).toBe("Yes");
      } finally {
        await minor.cleanup();
      }
    });

    it("rejects a referral that does not exist", async () => {
      // When - the booth section of a missing referral is saved
      const update = caller.referralRouter.updateBooth({
        id: -1,
        referredToId: null,
        memberInChargeId: null,
        guardiansContacted: null,
        classOfService: null,
      });
      // Then - it fails with NOT_FOUND instead of silently succeeding
      await expect(update).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("updateParty()", () => {
    it("defaults the party checkboxes to false on a new referral", async () => {
      // When - a referral is created
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      // Then - nothing is ticked yet
      expect(created).toMatchObject({
        presentAtReferralParty: false,
        followUp: false,
        doctorsUpdated: false,
      });
    });

    it("saves the party fields without touching other sections", async () => {
      // Given - a referral with booth details saved
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      await caller.referralRouter.updateBooth({
        id: created.id,
        referredToId: null,
        memberInChargeId: userId,
        guardiansContacted: "NotApplicable",
        classOfService: "DefinitiveTreatment",
        remarksAtBooth: "Booth remark",
      });
      // When - the party section is saved
      const updated = await caller.referralRouter.updateParty({
        id: created.id,
        memberOnRunId: userId,
        presentAtReferralParty: true,
        referralOutcome: "  Seen by surgeon  ",
        followUp: true,
        doctorsUpdated: true,
      });
      // Then - the party fields are saved (trimmed) and the booth is unchanged
      expect(updated).toMatchObject({
        memberOnRunId: userId,
        presentAtReferralParty: true,
        referralOutcome: "Seen by surgeon",
        followUp: true,
        doctorsUpdated: true,
        memberInChargeId: userId,
        guardiansContacted: "NotApplicable",
        classOfService: "DefinitiveTreatment",
        remarksAtBooth: "Booth remark",
      });
      // And - getById returns them for the party form
      const found = await caller.referralRouter.getById({ id: created.id });
      expect(found).toMatchObject({
        memberOnRunId: userId,
        presentAtReferralParty: true,
        referralOutcome: "Seen by surgeon",
        followUp: true,
        doctorsUpdated: true,
      });
    });

    it("clears the member and a blank outcome", async () => {
      // Given - a referral with party details saved
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      await caller.referralRouter.updateParty({
        id: created.id,
        memberOnRunId: userId,
        presentAtReferralParty: true,
        referralOutcome: "Seen",
        followUp: true,
        doctorsUpdated: true,
      });
      // When - it is saved again with every field cleared
      const updated = await caller.referralRouter.updateParty({
        id: created.id,
        memberOnRunId: null,
        presentAtReferralParty: false,
        referralOutcome: "   ",
        followUp: false,
        doctorsUpdated: false,
      });
      // Then - the member and outcome are null and the checkboxes false
      expect(updated).toMatchObject({
        memberOnRunId: null,
        presentAtReferralParty: false,
        referralOutcome: null,
        followUp: false,
        doctorsUpdated: false,
      });
    });

    it("rejects a referral that does not exist", async () => {
      // When - the party section of a missing referral is saved
      const update = caller.referralRouter.updateParty({
        id: -1,
        memberOnRunId: null,
        presentAtReferralParty: false,
        followUp: false,
        doctorsUpdated: false,
      });
      // Then - it fails with NOT_FOUND instead of silently succeeding
      await expect(update).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("updateMoney()", () => {
    it("saves the amounts exactly without touching other sections", async () => {
      // Given - a referral with party details saved
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Diagnostic",
      });
      await caller.referralRouter.updateParty({
        id: created.id,
        memberOnRunId: userId,
        presentAtReferralParty: true,
        referralOutcome: "Seen",
        followUp: true,
        doctorsUpdated: false,
      });
      // When - the money section is saved
      const updated = await caller.referralRouter.updateMoney({
        id: created.id,
        amountPaidUsd: "0.30",
        amountPaidRiels: 40000,
        memberWhoPaidId: userId,
      });
      // Then - the amounts are stored exactly and the party is unchanged
      expect(updated).toMatchObject({
        amountPaidUsd: "0.30",
        amountPaidRiels: 40000,
        memberWhoPaidId: userId,
        memberOnRunId: userId,
        presentAtReferralParty: true,
        referralOutcome: "Seen",
        followUp: true,
      });
      // And - getById returns them for the money form
      const found = await caller.referralRouter.getById({ id: created.id });
      expect(found).toMatchObject({
        amountPaidUsd: "0.30",
        amountPaidRiels: 40000,
        memberWhoPaidId: userId,
      });
    });

    it("pads whole USD amounts to 2 decimals", async () => {
      // Given - a referral
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Diagnostic",
      });
      // When - a whole USD amount is saved
      const updated = await caller.referralRouter.updateMoney({
        id: created.id,
        amountPaidUsd: "15",
        amountPaidRiels: null,
        memberWhoPaidId: null,
      });
      // Then - it comes back from numeric(10, 2) with 2 decimals
      expect(updated.amountPaidUsd).toBe("15.00");
    });

    it("clears every money field sent as null", async () => {
      // Given - a referral with a payment saved
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Diagnostic",
      });
      await caller.referralRouter.updateMoney({
        id: created.id,
        amountPaidUsd: "12.50",
        amountPaidRiels: 40000,
        memberWhoPaidId: userId,
      });
      // When - it is saved again cleared
      const updated = await caller.referralRouter.updateMoney({
        id: created.id,
        amountPaidUsd: null,
        amountPaidRiels: null,
        memberWhoPaidId: null,
      });
      // Then - every money field is null
      expect(updated).toMatchObject({
        amountPaidUsd: null,
        amountPaidRiels: null,
        memberWhoPaidId: null,
      });
    });

    it.each([
      ["a USD amount with 3 decimals", { amountPaidUsd: "12.345" }],
      ["a negative USD amount", { amountPaidUsd: "-5" }],
      [
        "a USD amount too large for numeric(10, 2)",
        { amountPaidUsd: "123456789" },
      ],
      ["a fractional riels amount", { amountPaidRiels: 100.5 }],
      ["a negative riels amount", { amountPaidRiels: -1 }],
    ])("rejects %s", async (_label, invalid) => {
      // When - an invalid amount is saved
      const update = caller.referralRouter.updateMoney({
        id: -1,
        amountPaidUsd: null,
        amountPaidRiels: null,
        memberWhoPaidId: null,
        ...invalid,
      });
      // Then - input validation rejects it before the database
      await expect(update).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("rejects a referral that does not exist", async () => {
      // When - the money section of a missing referral is saved
      const update = caller.referralRouter.updateMoney({
        id: -1,
        amountPaidUsd: null,
        amountPaidRiels: null,
        memberWhoPaidId: null,
      });
      // Then - it fails with NOT_FOUND instead of silently succeeding
      await expect(update).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("updateRun()", () => {
    let runId: number;

    beforeAll(async () => {
      [{ id: runId }] = await db
        .insert(referralRuns)
        .values({ date: RUN_DATE, time: "09:00" })
        .returning({ id: referralRuns.id });
    });

    it("schedules a referral on a run, and the list shows the run", async () => {
      // Given - an unscheduled referral
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      const before = await caller.referralRouter.getById({ id: created.id });
      expect(before).toMatchObject({
        referralRunId: null,
        runDate: null,
        runTime: null,
      });
      // When - it is put on the 9am run
      const updated = await caller.referralRouter.updateRun({
        id: created.id,
        referralRunId: runId,
      });
      // Then - the referral and the list both carry the run's date and time
      expect(updated.referralRunId).toBe(runId);
      const rows = await caller.referralRouter.list();
      expect(
        rows.find((r) => r.source === "referral" && r.id === created.id),
      ).toMatchObject({
        referralRunId: runId,
        runDate: RUN_DATE,
        runTime: "09:00:00",
      });
    });

    it("unschedules a referral with null", async () => {
      // Given - a referral on the 9am run
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      await caller.referralRouter.updateRun({
        id: created.id,
        referralRunId: runId,
      });
      // When - its run is cleared
      const updated = await caller.referralRouter.updateRun({
        id: created.id,
        referralRunId: null,
      });
      // Then - it is no longer scheduled
      expect(updated.referralRunId).toBeNull();
    });

    it("rejects a run that does not exist", async () => {
      // Given - a referral
      const created = await caller.referralRouter.create({
        consultId,
        referredFor: "Chronic",
      });
      // When - it is put on a run id that does not exist
      const update = caller.referralRouter.updateRun({
        id: created.id,
        referralRunId: -1,
      });
      // Then - it fails with BAD_REQUEST rather than a database error
      await expect(update).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "Referral run not found",
      });
    });

    it("rejects a referral that does not exist", async () => {
      // When - a missing referral is scheduled
      const update = caller.referralRouter.updateRun({
        id: -1,
        referralRunId: runId,
      });
      // Then - it fails with NOT_FOUND instead of silently succeeding
      await expect(update).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
