import { describe, expect, it } from "vitest";
import { TRPCError } from "@trpc/server";
import { mapDrizzleError, throwNotFound } from "@/server/utils/dbErrors";

function thrownBy(run: () => never): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  throw new Error("Expected the function to throw");
}

function expectTRPCError(error: unknown, code: string, message: string) {
  expect(error).toBeInstanceOf(TRPCError);
  expect((error as TRPCError).code).toBe(code);
  expect((error as TRPCError).message).toBe(message);
}

describe("mapDrizzleError", () => {
  it("maps a 23505 unique violation wrapped in error.cause to CONFLICT", () => {
    const error = thrownBy(() =>
      mapDrizzleError(
        { code: "SOMETHING_ELSE", cause: { code: "23505" } },
        { uniqueMessage: "Another village already has this code." },
      ),
    );

    expectTRPCError(
      error,
      "CONFLICT",
      "Another village already has this code.",
    );
  });

  it("maps a top-level 23505 code to CONFLICT", () => {
    const error = thrownBy(() =>
      mapDrizzleError(
        { code: "23505" },
        { uniqueMessage: "Another patient already has this id." },
      ),
    );

    expectTRPCError(error, "CONFLICT", "Another patient already has this id.");
  });

  it("maps a 23503 foreign key violation to CONFLICT", () => {
    const error = thrownBy(() =>
      mapDrizzleError(
        { cause: { code: "23503" } },
        { fkMessage: "This record is still referenced and cannot be deleted." },
      ),
    );

    expectTRPCError(
      error,
      "CONFLICT",
      "This record is still referenced and cannot be deleted.",
    );
  });

  it("rethrows an unrelated database error unchanged", () => {
    const error = { code: "40001", message: "serialization failure" };

    expect(
      thrownBy(() =>
        mapDrizzleError(error, {
          uniqueMessage: "unique",
          fkMessage: "foreign key",
        }),
      ),
    ).toBe(error);
  });

  it("rethrows a non-database error unchanged", () => {
    const error = new Error("boom");

    expect(
      thrownBy(() =>
        mapDrizzleError(error, {
          uniqueMessage: "unique",
          fkMessage: "foreign key",
        }),
      ),
    ).toBe(error);
  });

  it("rethrows a matched code when no message was supplied for it", () => {
    const error = { code: "23505" };

    expect(
      thrownBy(() => mapDrizzleError(error, { fkMessage: "foreign key" })),
    ).toBe(error);
  });

  it("uses the fallback message for an unrecognised error", () => {
    const error = thrownBy(() =>
      mapDrizzleError(
        { code: "40P01" },
        { fallback: "The database is busy, please try again." },
      ),
    );

    expectTRPCError(
      error,
      "INTERNAL_SERVER_ERROR",
      "The database is busy, please try again.",
    );
  });
});

describe("throwNotFound", () => {
  it("throws NOT_FOUND with the site's message", () => {
    const error = thrownBy(() => throwNotFound("Village code not found"));

    expectTRPCError(error, "NOT_FOUND", "Village code not found");
  });
});
