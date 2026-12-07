import {
  validateSplits,
  stockMedicineDisplay,
} from "@/lib/utils/medication-stock";
import { SplitPayload } from "@/types/medication-stock";
import { MAX_SPLITS } from "@/lib/constants/medicationStock";

function makeSplit(overrides: Partial<SplitPayload> = {}): SplitPayload {
  return {
    quantity: 5,
    location: "Shelf A",
    stockStatus: "active",
    remarks: "",
    ...overrides,
  };
}

describe("validateSplits", () => {
  it("rejects when there are no splits", () => {
    expect(validateSplits([], 10)).toEqual({
      success: false,
      message: "Submitting without a split does nothing!",
    });
  });

  it("rejects if there is only one split", () => {
    expect(validateSplits([makeSplit({ quantity: 10 })], 10)).toEqual({
      success: false,
      message:
        "Please use the editing function instead to edit a single split!",
    });
  });

  it("rejects if the length of splits exceed MAX_SPLITS", () => {
    const splits = Array.from({ length: MAX_SPLITS + 1 }, (_, index) =>
      makeSplit({ quantity: 1, location: `Shelf ${index}` }),
    );

    expect(validateSplits(splits, splits.length)).toEqual({
      success: false,
      message: "Please do not exceed " + MAX_SPLITS + " splits!",
    });
  });

  it("rejects if the total quantity in the splits does not equal the parent split quantity", () => {
    const splits = [
      makeSplit({ quantity: 4, location: "Shelf A" }),
      makeSplit({ quantity: 5, location: "Shelf B" }),
    ];

    expect(validateSplits(splits, 10)).toEqual({
      success: false,
      message: "Child stock quantity does not equal parent stock quantity!",
    });
  });

  it("rejects if splits are not distinct", () => {
    const splits = [makeSplit({ quantity: 5 }), makeSplit({ quantity: 5 })];

    expect(validateSplits(splits, 10)).toEqual({
      success: false,
      message: "Splits are not distinct!",
    });
  });

  it("accepts distinct splits that sum to the parent quantity at MAX_SPLITS", () => {
    const splits = Array.from({ length: MAX_SPLITS }, (_, index) =>
      makeSplit({ quantity: 1, location: `Shelf ${index}` }),
    );

    expect(validateSplits(splits, MAX_SPLITS)).toEqual({
      success: true,
      message: "Splits are valid!",
    });
  });

  it("accepts splits that differ only by stock status", () => {
    const splits = [
      makeSplit({ quantity: 3, stockStatus: "active" }),
      makeSplit({ quantity: 7, stockStatus: "donated" }),
    ];

    expect(validateSplits(splits, 10)).toEqual({
      success: true,
      message: "Splits are valid!",
    });
  });
});

describe("stockMedicineDisplay", () => {
  it.each([
    ["25mg", "Drug (25mg)", ""],
    ["100mg; keep dry", "Drug (100mg)", "keep dry"],
    ["Keep dry, 2.5 mg", "Drug (2.5 mg)", "Keep dry"],
    ["(25mg)", "Drug (25mg)", ""],
    ["125mg/5ml; suspension", "Drug (125mg/5ml)", "suspension"],
    ["25MCG", "Drug (25MCG)", ""],
    [null, "Drug", ""],
    ["Keep dry", "Drug", "Keep dry"],
    ["25mg or 50mg", "Drug", "25mg or 50mg"],
    ["25-50mg", "Drug", "25-50mg"],
    ["25/50mg", "Drug", "25/50mg"],
    ["25mg/kg", "Drug", "25mg/kg"],
  ])(
    "formats %j without changing the source record",
    (remarks, name, remaining) => {
      expect(stockMedicineDisplay("Drug", remarks)).toEqual({
        name,
        remarks: remaining,
      });
    },
  );
  it("does not duplicate an existing strength", () => {
    expect(stockMedicineDisplay("Drug (25mg)", "25 mg; keep dry")).toEqual({
      name: "Drug (25mg)",
      remarks: "keep dry",
    });
  });
  it("preserves conflicting strengths", () => {
    expect(stockMedicineDisplay("Drug (50mg)", "25mg")).toEqual({
      name: "Drug (50mg)",
      remarks: "25mg",
    });
  });
});
