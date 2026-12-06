/** Postgres error code for a unique constraint violation. */
export const PG_UNIQUE_VIOLATION = "23505";

/** Postgres error code for a foreign key violation. */
export const PG_FOREIGN_KEY_VIOLATION = "23503";

/**
 * The Postgres error code of a failed query, if it has one.
 * Drizzle wraps the driver error, so the code may be on the cause.
 */
export function getPgErrorCode(error: unknown): string | undefined {
  const dbError = error as { code?: string; cause?: { code?: string } };
  return dbError.cause?.code ?? dbError.code;
}
