import { mapTRPCErrorToUserMessage } from "@/lib/utils/trpc-errors";

const FALLBACK = "Something went wrong.";

function trpcError(
  code: string,
  message: string,
): { message: string; data: { code: string } } {
  return { message, data: { code } };
}

describe("mapTRPCErrorToUserMessage", () => {
  it("uses the fallback for a non-tRPC plain Error", () => {
    expect(
      mapTRPCErrorToUserMessage(new Error("Split failed"), {
        fallback: FALLBACK,
      }),
    ).toBe(FALLBACK);
  });

  it("uses the fallback for non-object thrown values", () => {
    for (const thrown of [undefined, null, "boom", 42]) {
      expect(mapTRPCErrorToUserMessage(thrown, { fallback: FALLBACK })).toBe(
        FALLBACK,
      );
    }
  });

  it("uses the fallback when the tRPC error has no data object", () => {
    expect(
      mapTRPCErrorToUserMessage(
        { message: "No metadata" },
        {
          fallback: FALLBACK,
        },
      ),
    ).toBe(FALLBACK);
  });

  it("uses the server message for a CONFLICT error", () => {
    expect(
      mapTRPCErrorToUserMessage(
        trpcError("CONFLICT", "Another village already has this code."),
        { fallback: FALLBACK },
      ),
    ).toBe("Another village already has this code.");
  });

  it("uses the fallback for a CONFLICT error with a blank message", () => {
    expect(
      mapTRPCErrorToUserMessage(trpcError("CONFLICT", "   "), {
        fallback: FALLBACK,
      }),
    ).toBe(FALLBACK);
  });

  it("uses the server message for an UNPROCESSABLE_CONTENT error", () => {
    expect(
      mapTRPCErrorToUserMessage(
        trpcError("UNPROCESSABLE_CONTENT", "Quantity is too large."),
        { fallback: FALLBACK },
      ),
    ).toBe("Quantity is too large.");
  });

  it("always uses the fallback for an INTERNAL_SERVER_ERROR, even when it has a message", () => {
    expect(
      mapTRPCErrorToUserMessage(
        trpcError("INTERNAL_SERVER_ERROR", "Prisma exploded in prod"),
        { fallback: FALLBACK },
      ),
    ).toBe(FALLBACK);
  });

  it("uses the fallback for other codes without an override", () => {
    for (const code of [
      "NOT_FOUND",
      "FORBIDDEN",
      "UNAUTHORIZED",
      "BAD_REQUEST",
      "TOO_MANY_REQUESTS",
    ]) {
      expect(
        mapTRPCErrorToUserMessage(trpcError(code, "Server copy"), {
          fallback: FALLBACK,
        }),
      ).toBe(FALLBACK);
    }
  });

  it("uses a per-code override for other codes", () => {
    expect(
      mapTRPCErrorToUserMessage(trpcError("NOT_FOUND", "Server copy"), {
        fallback: FALLBACK,
        messages: { NOT_FOUND: "That patient no longer exists." },
      }),
    ).toBe("That patient no longer exists.");
  });

  it("does not use an override for codes that always fall back", () => {
    expect(
      mapTRPCErrorToUserMessage(
        trpcError("INTERNAL_SERVER_ERROR", "Server copy"),
        {
          fallback: FALLBACK,
          messages: { NOT_FOUND: "That patient no longer exists." },
        },
      ),
    ).toBe(FALLBACK);
  });
});
