// @vitest-environment node
// Run only against an isolated local database with a synthetic linked user.
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { db } from "@/db/drizzle";
import { eyesight, patients, villageCodes, visits } from "@/db/schema";
import { appRouter } from "@/server/routers/_app";
import type { Context } from "@/server/context";
import { getLinkedTestUser } from "./testUsers";

describe("eyesightRouter independent low-vision answers", () => {
  let patientId: number;
  let villageId: number;
  let visitId: number;
  let caller: ReturnType<typeof appRouter.createCaller>;
  const right = { fingers: true, hand: false, light: false };
  const left = { fingers: false, hand: true, light: true };

  beforeAll(async () => {
    const { authUserId } = await getLinkedTestUser();
    caller = appRouter.createCaller({
      user: { id: authUserId },
    } as unknown as Context);
    [{ id: patientId }] = await db
      .insert(patients)
      .values({
        name: "Independent Vision QA",
        drugAllergy: "NKDA",
        gender: "female",
        dateOfBirth: new Date("1990-01-01"),
        patientImagePublicId: "qa/placeholder",
        hasPoorCard: false,
        hasBS2Card: false,
        hasSabaiCard: false,
      })
      .returning({ id: patients.id });
    [{ id: villageId }] = await db
      .insert(villageCodes)
      .values({
        code: "VQA",
        name: "Vision QA",
        colorHex: "#123456",
      })
      .returning({ id: villageCodes.id });
    [{ id: visitId }] = await db
      .insert(visits)
      .values({
        patientId,
        villageCodeId: villageId,
      })
      .returning({ id: visits.id });
  });
  beforeEach(async () => {
    await db.delete(eyesight).where(eq(eyesight.visitId, visitId));
  });
  afterAll(async () => {
    await db.delete(eyesight).where(eq(eyesight.visitId, visitId));
    await db.delete(visits).where(eq(visits.id, visitId));
    await db.delete(patients).where(eq(patients.id, patientId));
    await db.delete(villageCodes).where(eq(villageCodes.id, villageId));
  });

  it("persists independent answers and derives codes through create, upsert, and both updates", async () => {
    const created = await caller.eyesightRouter.create({
      visitId,
      lowVisionResults: { rightEyeDegree: right },
    });
    expect(created.rightEyeDegree).toBe("CF");
    await caller.eyesightRouter.create({
      visitId,
      lowVisionResults: { leftEyeDegree: left },
    });
    await caller.eyesightRouter.updateByVisitId({
      visitId,
      lowVisionResults: { rightEyeDegreeAfterGlasses: left },
    });
    await caller.eyesightRouter.update({
      id: created.id,
      lowVisionResults: { leftEyeDegreeAfterGlasses: right },
    });
    const saved = await caller.eyesightRouter.getByVisitId({ visitId });
    expect(saved).toMatchObject({
      id: created.id,
      rightEyeDegree: "CF",
      leftEyeDegree: "HM",
      rightEyeDegreeAfterGlasses: "HM",
      leftEyeDegreeAfterGlasses: "CF",
      lowVisionResults: {
        rightEyeDegree: right,
        leftEyeDegree: left,
        rightEyeDegreeAfterGlasses: left,
        leftEyeDegreeAfterGlasses: right,
      },
    });
    expect(await caller.eyesightRouter.getById({ id: created.id })).toEqual(
      saved,
    );
  });

  it("clears superseded answers on a fresh chart reading and preserves the other eye", async () => {
    await caller.eyesightRouter.create({
      visitId,
      lowVisionResults: { rightEyeDegree: right, leftEyeDegree: left },
    });
    const saved = await caller.eyesightRouter.updateByVisitId({
      visitId,
      rightEyeDegree: "6/6",
    });
    expect(saved.rightEyeDegree).toBe("6/6");
    expect(saved.lowVisionResults).toEqual({
      rightEyeDegree: null,
      leftEyeDegree: left,
    });
  });

  it.each(["6/60", "6/120", "6/60-1", "6/120+1"])(
    "preserves %s during create, upsert, and answer-only partial updates",
    async (reading) => {
      const created = await caller.eyesightRouter.create({
        visitId,
        rightEyeDegree: reading,
        leftEyeDegreeAfterGlasses: reading,
        lowVisionResults: {
          rightEyeDegree: right,
          leftEyeDegreeAfterGlasses: left,
        },
      });
      expect(created.rightEyeDegree).toBe(reading);
      expect(created.leftEyeDegreeAfterGlasses).toBe(reading);
      await caller.eyesightRouter.create({
        visitId,
        lowVisionResults: { rightEyeDegree: left },
      });
      await caller.eyesightRouter.updateByVisitId({
        visitId,
        lowVisionResults: { rightEyeDegree: right },
      });
      await caller.eyesightRouter.update({
        id: created.id,
        lowVisionResults: { leftEyeDegreeAfterGlasses: right },
      });
      const saved = await caller.eyesightRouter.getByVisitId({ visitId });
      expect(saved).toMatchObject({
        rightEyeDegree: reading,
        leftEyeDegreeAfterGlasses: reading,
        lowVisionResults: {
          rightEyeDegree: right,
          leftEyeDegreeAfterGlasses: right,
        },
      });
    },
  );

  it("keeps legacy codes when no independent answers were recorded", async () => {
    const created = await caller.eyesightRouter.create({
      visitId,
      rightEyeDegree: "NLP",
    });
    expect(created.lowVisionResults).toBeNull();
    await caller.eyesightRouter.update({
      id: created.id,
      comments: "Reviewed",
    });
    expect(
      (await caller.eyesightRouter.getByVisitId({ visitId }))?.rightEyeDegree,
    ).toBe("NLP");
  });

  it.each([
    { rightEyeDegree: { fingers: true, hand: false, light: "No" } },
    {
      rightEyeDegree: { fingers: true, hand: false, light: null, extra: true },
    },
    { unknownEye: right },
    { rightEyeDegree: { fingers: true } },
  ])("rejects malformed or unknown answer fields", async (answers) => {
    await expect(
      caller.eyesightRouter.create({
        visitId,
        lowVisionResults: answers as never,
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });
});
