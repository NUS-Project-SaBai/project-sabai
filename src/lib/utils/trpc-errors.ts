/**
 * Error codes whose server-authored messages are safe and useful to show to a
 * user. These are expected, actionable failures (e.g. a duplicate village
 * code) rather than unexpected crashes.
 */
export type ActionableErrorCode =
  | "CONFLICT"
  | "NOT_FOUND"
  | "UNPROCESSABLE_CONTENT"
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "BAD_REQUEST";

export type TRPCErrorMessageContext = {
  /** Copy to show when no more specific, user-safe message is available. */
  fallback: string;
  /**
   * Optional per-code overrides for codes that would otherwise use the
   * fallback, e.g. `{ NOT_FOUND: "That patient no longer exists." }`.
   */
  messages?: Partial<Record<ActionableErrorCode, string>>;
};

function readErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const data = (error as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) return undefined;

  const code = (data as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

function readErrorMessage(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;

  const message = (error as { message?: unknown }).message;
  return typeof message === "string" && message.trim() !== ""
    ? message
    : undefined;
}

/**
 * Turns a thrown value into copy a user can read.
 *
 * Policy:
 * - Not shaped like a tRPC error (no `error.data.code`): `fallback`. This
 *   covers plain `Error`s, strings, `null`, and unexpected throw sites.
 * - `CONFLICT` / `UNPROCESSABLE_CONTENT`: the server-authored `message`, since
 *   these describe a specific, user-fixable problem. Falls back when the
 *   message is missing or blank.
 * - `INTERNAL_SERVER_ERROR`: always `fallback`. The server also masks this
 *   message, but the client must not leak an unexpected internal message if a
 *   caller passes an unmasked one.
 * - Any other code: `fallback`, unless `messages` supplies an override for
 *   that code.
 */
export function mapTRPCErrorToUserMessage(
  error: unknown,
  { fallback, messages }: TRPCErrorMessageContext,
): string {
  const code = readErrorCode(error);

  if (code === undefined) return fallback;

  switch (code) {
    case "CONFLICT":
    case "UNPROCESSABLE_CONTENT":
      return readErrorMessage(error) ?? fallback;
    case "INTERNAL_SERVER_ERROR":
      return fallback;
    default:
      return messages?.[code as ActionableErrorCode] ?? fallback;
  }
}
