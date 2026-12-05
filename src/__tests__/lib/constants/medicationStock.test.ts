import {
  isStockLocked,
  LOCKED_STOCK_STATUSES,
  MEDICATION_STATUS_VALUES,
  stockPageStatusValues,
} from "@/lib/constants/medicationStock";

describe("isStockLocked", () => {
  it.each(["reserved", "dispensed"] as const)("locks %s stock", (status) => {
    expect(isStockLocked(status)).toBe(true);
  });

  it.each(["active", "discarded", "donated"] as const)(
    "does not lock %s stock",
    (status) => {
      expect(isStockLocked(status)).toBe(false);
    },
  );

  it("only lists statuses that exist in the medication status enum", () => {
    expect(
      LOCKED_STOCK_STATUSES.every((status) =>
        MEDICATION_STATUS_VALUES.includes(status),
      ),
    ).toBe(true);
  });

  it("does not lock a status outside the medication status enum", () => {
    expect(isStockLocked("unknown")).toBe(false);
  });
});

describe("stockPageStatusValues", () => {
  it("is the exact complement of the locked statuses", () => {
    expect(stockPageStatusValues).toEqual(["active", "discarded", "donated"]);
    expect(stockPageStatusValues.filter(isStockLocked)).toEqual([]);
    expect(
      MEDICATION_STATUS_VALUES.filter((status) => !isStockLocked(status)),
    ).toEqual([...stockPageStatusValues]);
  });
});
