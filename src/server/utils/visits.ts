import { visits } from "@/db/schema/patients";
import { db } from "@/db/drizzle";
import type { Tx } from "@/db/withUserTransaction";

type DbExecutor = typeof db | Tx;

/** Opens a visit for a patient at the given village, dated now. */
export async function openVisitForPatient(
  executor: DbExecutor,
  patientId: number,
  villageCodeId: number,
) {
  const [visit] = await executor
    .insert(visits)
    .values({ patientId, villageCodeId, date: new Date() })
    .returning();

  return visit;
}
