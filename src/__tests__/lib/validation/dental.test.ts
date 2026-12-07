import { describe, it, expect, expectTypeOf } from "vitest";
import { getTableColumns } from "drizzle-orm";
import { dental, type Dental } from "@/db/schema/dental";
import {
  dentalHistorySchema,
  dentalReferralSchema,
  DENTAL_TEXT_MAX,
  dentalSchema,
  nullDefaults,
  type DentalFields,
} from "@/lib/validation/dental";

const nonEditableColumns = ["id", "visitId", "createdAt"] as const;

describe("dentalSchema", () => {
  it("covers exactly the editable dental columns", () => {
    const editableColumns = Object.keys(getTableColumns(dental)).filter(
      (key) => !(nonEditableColumns as readonly string[]).includes(key),
    );
    expect(Object.keys(dentalSchema.shape).sort()).toEqual(
      editableColumns.sort(),
    );
  });

  it("matches the dental column types", () => {
    // Checked by `tsc`: fails to compile if a field's type drifts from its column.
    expectTypeOf<DentalFields>().toEqualTypeOf<
      Omit<Dental, (typeof nonEditableColumns)[number]>
    >();
  });
});

describe("nullDefaults", () => {
  it("sets every field of the schema to null", () => {
    const defaults = nullDefaults(dentalHistorySchema);
    expect(Object.keys(defaults)).toEqual(
      Object.keys(dentalHistorySchema.shape),
    );
    expect(Object.values(defaults).every((value) => value === null)).toBe(true);
  });
});

describe("dental referral validation", () => {
  it.each(["restorative", "extraction", "perio", "other", "not referred"])(
    "accepts referral reason %s",
    (referredFor) => {
      expect(
        dentalReferralSchema.parse({
          ...nullDefaults(dentalReferralSchema),
          referredFor,
        }).referredFor,
      ).toBe(referredFor);
    },
  );
  it.each(["urgent", "early", "routine"])(
    "accepts priority %s",
    (referralPriority) => {
      expect(
        dentalReferralSchema.parse({
          ...nullDefaults(dentalReferralSchema),
          referralPriority,
        }).referralPriority,
      ).toBe(referralPriority);
    },
  );
  it("supports unanswered and partial records", () => {
    expect(
      dentalReferralSchema.parse(nullDefaults(dentalReferralSchema)),
    ).toEqual({
      referredFor: null,
      referralPriority: null,
      referralNotes: null,
      recommendedFacility: null,
    });
    expect(dentalSchema.partial().parse({ chiefComplaint: "Pain" })).toEqual({
      chiefComplaint: "Pain",
    });
  });
  it.each(["referredFor", "referralPriority"])(
    "rejects invalid %s values",
    (field) => {
      expect(
        dentalReferralSchema.safeParse({
          ...nullDefaults(dentalReferralSchema),
          [field]: "invalid",
        }).success,
      ).toBe(false);
    },
  );
  it.each(["referralNotes", "recommendedFacility"])(
    "enforces the database length limit for %s",
    (field) => {
      expect(
        dentalReferralSchema.safeParse({
          ...nullDefaults(dentalReferralSchema),
          [field]: "a".repeat(DENTAL_TEXT_MAX),
        }).success,
      ).toBe(true);
      expect(
        dentalReferralSchema.safeParse({
          ...nullDefaults(dentalReferralSchema),
          [field]: "a".repeat(DENTAL_TEXT_MAX + 1),
        }).success,
      ).toBe(false);
    },
  );
});
