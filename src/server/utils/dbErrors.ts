import { TRPCError } from "@trpc/server";

/**
 * The shared translation from Postgres constraint errors to tRPC errors.
 *
 * Drizzle wraps driver errors, so the Postgres SQLSTATE lives on
 * `error.cause.code` when there is a cause and on `error.code` otherwise
 * (postgres-js puts it on the top-level error).
 */
type DrizzleErrorMessages = {
  /** Message for a 23505 unique violation, e.g. a duplicate code. */
  uniqueMessage?: string;
  /** Message for a 23503 foreign key violation, e.g. deleting a referenced row. */
  fkMessage?: string;
  /**
   * Message for any other database failure. When omitted, the original error
   * is rethrown and the tRPC error formatter turns it into the generic 500.
   */
  fallback?: string;
};

function postgresErrorCode(error: unknown): string | undefined {
  const dbError = error as
    | {
        code?: string;
        cause?: { code?: string };
      }
    | null
    | undefined;

  return dbError?.cause?.code ?? dbError?.code;
}

/**
 * Translates a Drizzle/Postgres error into a TRPCError, or rethrows it.
 * Always throws, so it can be used as the body of a `catch` block.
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

/**
 * Throws the NOT_FOUND error for an update/delete that matched no row. Each
 * caller passes its own message so existing user-visible copy is preserved.
 */
export function throwNotFound(message: string): never {
  throw new TRPCError({ code: "NOT_FOUND", message });
}
