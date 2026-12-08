import { z } from "zod";
import { eq } from "drizzle-orm";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { childVitals, vitals } from "@/db/schema/vitals";

const selectChildVitalsFields = {
  id: childVitals.id,
  grossMotor: childVitals.grossMotor,
  redReflex: childVitals.redReflex,
  scoliosis: childVitals.scoliosis,
  pallor: childVitals.pallor,
  oralCavity: childVitals.oralCavity,
  heart: childVitals.heart,
  abdomen: childVitals.abdomen,
  lungs: childVitals.lungs,
  hernialOrifices: childVitals.hernialOrifices,
  vitalId: childVitals.vitalId,
};

export const childVitalsRouter = router({
  /**
   * Retrieves the child-vitals (registration screening) record for a visit by
   * joining through the visit's vitals row.
   */
  getByVisitId: protectedProcedure
    .input(z.object({ visitId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const rows = await db
        .select(selectChildVitalsFields)
        .from(childVitals)
        .innerJoin(vitals, eq(childVitals.vitalId, vitals.id))
        .where(eq(vitals.visitId, input.visitId))
        .limit(1);

      return rows[0] ?? null;
    }),

  /**
   * Retrieves a child-vitals record by its vital ID.
   */
  getByVitalId: protectedProcedure
    .input(z.object({ vitalId: z.number().int().positive() }))
    .query(async ({ input }) => {
      const rows = await db
        .select(selectChildVitalsFields)
        .from(childVitals)
        .where(eq(childVitals.vitalId, input.vitalId))
        .limit(1);

      return rows[0] ?? null;
    }),
});
