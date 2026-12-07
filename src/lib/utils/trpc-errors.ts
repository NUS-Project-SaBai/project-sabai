/** Expected, user-fixable failures whose copy `messages` can override. */
export type ActionableErrorCode =
  | "CONFLICT"
  | "NOT_FOUND"
  | "UNPROCESSABLE_CONTENT"
  | "FORBIDDEN"
  | "UNAUTHORIZED"
  | "BAD_REQUEST";

export type TRPCErrorMessageContext = {
  fallback: string;
  /** Per-code copy, e.g. `{ NOT_FOUND: "That patient no longer exists." }`. */
  messages?: Partial<Record<ActionableErrorCode, string>>;
};

type MaybeTRPCError = { message?: unknown; data?: { code?: unknown } } | null;

/**
 * Turns a thrown value into copy a user can read. `CONFLICT` and
 * `UNPROCESSABLE_CONTENT` show the server's message (if not blank); other
 * codes show their `messages` override. Everything else, including
 * `INTERNAL_SERVER_ERROR` and non-tRPC errors, shows `fallback`.
 */
export function mapTRPCErrorToUserMessage(
  error: unknown,
  { fallback, messages }: TRPCErrorMessageContext,
): string {
  const { message, data } = (error as MaybeTRPCError) ?? {};
  const code = data?.code;
  if (typeof code !== "string") return fallback;

  switch (code) {
    case "CONFLICT":
    case "UNPROCESSABLE_CONTENT":
      return typeof message === "string" && message.trim() !== ""
        ? message
        : fallback;
    case "INTERNAL_SERVER_ERROR":
      return fallback;
    default:
      return messages?.[code as ActionableErrorCode] ?? fallback;
  }
}
