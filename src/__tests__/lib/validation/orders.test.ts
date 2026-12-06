import {
  POSITIVE_QUANTITY_MESSAGE,
  positiveQuantity,
} from "@/lib/validation/orders";

describe("positiveQuantity", () => {
  it("accepts whole quantities of at least one", () => {
    expect(positiveQuantity.parse(1)).toBe(1);
    expect(positiveQuantity.parse(250)).toBe(250);
  });

  it.each([0, -1, 1.5])("rejects %s", (quantity) => {
    const result = positiveQuantity.safeParse(quantity);
    expect(result.success).toBe(false);
  });

  it("reports zero and negative values with the shared message", () => {
    for (const quantity of [0, -10]) {
      const result = positiveQuantity.safeParse(quantity);
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe(POSITIVE_QUANTITY_MESSAGE);
      }
    }
  });

  it("shares the message with every quantity form", () => {
    expect(POSITIVE_QUANTITY_MESSAGE).toBe(
      "Please input only positive values.",
    );
  });
});
