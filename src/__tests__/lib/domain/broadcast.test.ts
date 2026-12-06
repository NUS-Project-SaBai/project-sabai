import { describe, expect, it } from "vitest";
import { broadcastDelivery } from "@/lib/domain/broadcast";

describe("broadcastDelivery", () => {
  it.each([
    { publishedAt: null, attempts: 0, expected: "pending" },
    { publishedAt: null, attempts: 1, expected: "failed" },
    { publishedAt: null, attempts: 3, expected: "failed" },
    { publishedAt: new Date(), attempts: 0, expected: "published" },
    // Published after a failed attempt (by a retry relay).
    { publishedAt: new Date(), attempts: 2, expected: "published" },
    { publishedAt: "2026-01-01T00:00:00Z", attempts: 0, expected: "published" },
  ])(
    "publishedAt=$publishedAt attempts=$attempts -> $expected",
    ({ publishedAt, attempts, expected }) => {
      expect(broadcastDelivery({ publishedAt, attempts })).toBe(expected);
    },
  );
});
