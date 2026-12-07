import { TRPCError } from "@trpc/server";

type DrizzleErrorMessages = {
  /** For a 23505 unique violation, e.g. a duplicate code. */
  uniqueMessage?: string;
  /** For a 23503 foreign key violation, e.g. deleting a referenced row. */
  fkMessage?: string;
  /** For any other error. When omitted, the error is rethrown as is. */
  fallback?: string;
};

// Drizzle wraps driver errors, so the SQLSTATE is on `error.cause.code`;
// postgres-js errors thrown directly carry it on `error.code`.
function postgresErrorCode(error: unknown): string | undefined {
  const dbError = error as
    | { code?: string; cause?: { code?: string } }
    | null
    | undefined;
  return dbError?.cause?.code ?? dbError?.code;
}

/**
 * Translates a Drizzle/Postgres error into a TRPCError, or rethrows it.
 * Always throws, so it can be the body of a `catch` block.
 */
export function mapDrizzleError(
  error: unknown,
  { uniqueMessage, fkMessage, fallback }: DrizzleErrorMessages,
): never {
  const code = postgresErrorCode(error);

  if (code === "23505" && uniqueMessage) {
    throw new TRPCError({ code: "CONFLICT", message: uniqueMessage });
  }

  if (code === "23503" && fkMessage) {
    throw new TRPCError({ code: "CONFLICT", message: fkMessage });
  }

  if (fallback) {
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: fallback,
    });
  }

  throw error;
}

export function throwNotFound(message: string): never {
  throw new TRPCError({ code: "NOT_FOUND", message });
}
