/** Postgres `unique_violation`. */
const UNIQUE_VIOLATION = "23505";

/**
 * Whether a database error is a unique-constraint violation. Drizzle wraps
 * the driver error, so the code may be on the error itself or its `cause`.
 */
export function isUniqueViolation(error: unknown): boolean {
  const dbError = error as {
    code?: string;
    cause?: { code?: string };
  };
  return (dbError.cause?.code ?? dbError.code) === UNIQUE_VIOLATION;
}
