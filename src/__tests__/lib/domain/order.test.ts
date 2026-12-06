import {
  ORDER_RESOLUTIONS,
  ORDER_TRANSITIONS,
  orderTransitionError,
  stockStatusOnResolve,
} from "@/lib/domain/order";
import { ORDER_STATUSES, RESOLVED_ORDER_STATUSES } from "@/lib/constants/order";

describe("ORDER_TRANSITIONS", () => {
  it("covers every order status", () => {
    expect(Object.keys(ORDER_TRANSITIONS).sort()).toEqual(
      [...ORDER_STATUSES].sort(),
    );
  });

  it.each([
    ["PENDING", "APPROVED", null],
    ["PENDING", "CANCELLED", null],
    ["APPROVED", "APPROVED", "This order has already been dispensed."],
    ["APPROVED", "CANCELLED", "This order has already been dispensed."],
    ["CANCELLED", "APPROVED", "This order has already been rejected."],
    ["CANCELLED", "CANCELLED", "This order has already been rejected."],
  ] as const)("%s -> %s", (from, to, error) => {
    expect(orderTransitionError(from, to)).toBe(error);
  });
});

describe("ORDER_RESOLUTIONS", () => {
  it("has one entry per resolved status", () => {
    expect(Object.keys(ORDER_RESOLUTIONS).sort()).toEqual(
      [...RESOLVED_ORDER_STATUSES].sort(),
    );
  });

  it.each([
    ["APPROVED", "Dispense", "dispensed", "dispensed"],
    ["CANCELLED", "Reject", "rejected", "active"],
  ] as const)(
    "%s is the %s action and moves reserved stock to %s",
    (status, action, done, stockStatus) => {
      expect(ORDER_RESOLUTIONS[status].action).toBe(action);
      expect(ORDER_RESOLUTIONS[status].done).toBe(done);
      expect(stockStatusOnResolve(status)).toBe(stockStatus);
    },
  );
});
