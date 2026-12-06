import { describe, expect, it } from "vitest";
import { CONSULT_EDIT_WINDOW_MS } from "@/lib/constants/consults";
import {
  CONSULT_EDIT_MESSAGES,
  canEditConsult,
  isConsultAuthor,
} from "@/lib/domain/consult";

const NOW = Date.parse("2026-06-01T12:00:00Z");
const AUTHOR = "author-id";
const OTHER = "other-id";

describe("canEditConsult", () => {
  it.each([
    {
      label: "author, just written",
      userId: AUTHOR,
      age: 0,
      expected: { ok: true },
    },
    {
      label: "author, at the end of the window",
      userId: AUTHOR,
      age: CONSULT_EDIT_WINDOW_MS,
      expected: { ok: true },
    },
    {
      label: "author, after the window",
      userId: AUTHOR,
      age: CONSULT_EDIT_WINDOW_MS + 1,
      expected: {
        ok: false,
        reason: "window-closed",
        message: CONSULT_EDIT_MESSAGES["window-closed"],
      },
    },
    {
      label: "another doctor, within the window",
      userId: OTHER,
      age: 0,
      expected: {
        ok: false,
        reason: "not-author",
        message: CONSULT_EDIT_MESSAGES["not-author"],
      },
    },
    {
      // Authorship is checked first, as the router did.
      label: "another doctor, after the window",
      userId: OTHER,
      age: CONSULT_EDIT_WINDOW_MS + 1,
      expected: {
        ok: false,
        reason: "not-author",
        message: CONSULT_EDIT_MESSAGES["not-author"],
      },
    },
  ])("$label", ({ userId, age, expected }) => {
    const consult = { doctorId: AUTHOR, createdAt: new Date(NOW - age) };
    expect(canEditConsult(consult, userId, NOW)).toEqual(expected);
  });

  it("accepts an ISO string date", () => {
    const createdAt = new Date(NOW - 1000).toISOString();
    expect(
      canEditConsult({ doctorId: AUTHOR, createdAt }, AUTHOR, NOW),
    ).toEqual({ ok: true });
  });
});

describe("isConsultAuthor", () => {
  it.each([
    [AUTHOR, true],
    [OTHER, false],
  ])("%s -> %s", (userId, expected) => {
    expect(isConsultAuthor({ doctorId: AUTHOR }, userId)).toBe(expected);
  });
});
