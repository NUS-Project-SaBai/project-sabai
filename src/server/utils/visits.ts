import { visits } from "@/db/schema/patients";
import { db } from "@/db/drizzle";
import type { Tx } from "@/db/withUserTransaction";

// Accept either the shared connection or a transaction handle, so callers can
// open the visit on its own or as part of a larger write.
type DbExecutor = typeof db | Tx;

/**
 * Opens a visit for a patient at the given village, dated now.
 *
 * Used for a patient's first visit at registration and when a returning
 * patient is re-identified by face.
 */
export async function openVisitForPatient(
  executor: DbExecutor,
  patientId: number,
  villageCodeId: number,
  registrationRemarks?: string | null,
) {
  const [visit] = await executor
    .insert(visits)
    .values({
      patientId,
      villageCodeId,
      date: new Date(),
      registrationRemarks: registrationRemarks ?? null,
    })
    .returning();

  return visit;
}
