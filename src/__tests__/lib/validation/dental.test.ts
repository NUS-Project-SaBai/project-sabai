import { describe, it, expect, expectTypeOf } from "vitest";
import { getTableColumns } from "drizzle-orm";
import { dental, type Dental } from "@/db/schema/dental";
import {
  dentalHistorySchema,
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
