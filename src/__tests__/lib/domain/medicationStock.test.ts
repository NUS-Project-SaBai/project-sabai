import {
  availableQuantityBy,
  daysUntilExpiry,
  expiryCutoff,
  expiryFlag,
  isAvailableStock,
  isExpired,
  isLiveStock,
  isStockLockedStatus,
  STAFF_SETTABLE_STOCK_STATUSES,
  STOCK_TRANSITIONS,
  stockLevel,
  stockPhase,
  stockStatusAfter,
  stockTargets,
  stockTransitionError,
  type StockEvent,
  type StockStatus,
} from "@/lib/domain/medicationStock";
import {
  isStockLocked,
  LOCKED_STOCK_STATUSES,
  MEDICATION_STATUS_VALUES,
} from "@/lib/constants/medicationStock";

const STAFF = ["active", "discarded", "donated"];

describe("STOCK_TRANSITIONS", () => {
  it("covers every status in the enum", () => {
    expect(Object.keys(STOCK_TRANSITIONS).sort()).toEqual(
      [...MEDICATION_STATUS_VALUES].sort(),
    );
  });

  // from, event, allowed targets (empty: refused)
  it.each<[StockStatus, StockEvent, string[]]>([
    ["active", "edit", STAFF],
    ["active", "split", STAFF],
    ["active", "reserve", ["reserved"]],
    ["active", "dispense", []],
    ["active", "cancel", []],
    // Decision kept: discarded and donated stock can go back to active.
    ["discarded", "edit", STAFF],
    ["discarded", "split", STAFF],
    ["discarded", "reserve", []],
    ["donated", "edit", STAFF],
    ["donated", "split", STAFF],
    ["donated", "reserve", []],
    ["reserved", "edit", []],
    ["reserved", "split", []],
    ["reserved", "reserve", []],
    ["reserved", "dispense", ["dispensed"]],
    ["reserved", "cancel", ["active"]],
    ["dispensed", "edit", []],
    ["dispensed", "split", []],
    ["dispensed", "dispense", []],
    ["dispensed", "cancel", []],
  ])("%s --%s--> %j", (from, event, targets) => {
    expect(stockTargets(from, event)).toEqual(targets);
  });

  it("refuses unknown statuses", () => {
    expect(stockTargets("unknown", "edit")).toEqual([]);
  });

  it("lets staff set only the staff-settable statuses", () => {
    expect(STAFF_SETTABLE_STOCK_STATUSES).toEqual(STAFF);
  });

  it("agrees with the locked statuses constant", () => {
    expect(MEDICATION_STATUS_VALUES.filter(isStockLockedStatus)).toEqual(
      MEDICATION_STATUS_VALUES.filter((status) =>
        (LOCKED_STOCK_STATUSES as readonly string[]).includes(status),
      ),
    );
    expect(isStockLocked("unknown")).toBe(false);
  });
});

describe("stockStatusAfter", () => {
  it.each([
    ["active", "reserve", "reserved"],
    ["reserved", "dispense", "dispensed"],
    ["reserved", "cancel", "active"],
  ] as const)("%s --%s--> %s", (from, event, to) => {
    expect(stockStatusAfter(from, event)).toBe(to);
  });

  it("throws for a system event the table refuses", () => {
    expect(() => stockStatusAfter("dispensed", "cancel")).toThrow();
  });
});

describe("stockPhase / stockTransitionError", () => {
  const row = (stockStatus: string, quantity = 10) => ({
    stockStatus,
    quantity,
  });

  it("treats a zero-quantity row as split away", () => {
    expect(stockPhase(row("active", 0))).toBe("split");
    expect(stockPhase(row("active", 5))).toBe("active");
  });

  it.each<[string, number, StockEvent, string | undefined, RegExp | null]>([
    ["active", 10, "edit", "discarded", null],
    ["discarded", 10, "edit", "active", null],
    ["donated", 10, "edit", undefined, null],
    ["active", 10, "split", undefined, null],
    ["active", 10, "edit", "reserved", /cannot be set to reserved/],
    ["reserved", 10, "edit", undefined, /reserved for a pending order/],
    ["dispensed", 10, "edit", undefined, /has been dispensed/],
    ["reserved", 10, "split", undefined, /reserved for a pending order/],
    // Split away after the dialog opened: tell the user to reopen.
    ["active", 0, "edit", "active", /Close this and reopen/],
    ["active", 0, "split", undefined, /already been split/],
  ])("%s (qty %i) %s -> %s", (stockStatus, quantity, event, to, expected) => {
    const error = stockTransitionError(row(stockStatus, quantity), event, to);
    if (expected === null) expect(error).toBeNull();
    else expect(error).toMatch(expected);
  });
});

describe("isLiveStock", () => {
  it.each([
    ["active", true],
    ["reserved", true],
    ["discarded", false],
    ["donated", false],
    ["dispensed", false],
  ])("%s -> %s", (status, live) => {
    expect(isLiveStock(status)).toBe(live);
  });
});

describe("expiry (UTC calendar day rule)", () => {
  const expiry = new Date("2026-12-06T00:00:00Z");

  it.each([
    ["the day before", "2026-12-05T12:00:00Z", false, 1, "soon"],
    ["the start of the expiry day", "2026-12-06T00:00:00Z", false, 0, "soon"],
    ["the end of the expiry day", "2026-12-06T23:59:59Z", false, 0, "soon"],
    ["the next day", "2026-12-07T00:00:00Z", true, -1, "expired"],
    ["90 days before", "2026-09-07T10:00:00Z", false, 90, null],
    ["89 days before", "2026-09-08T10:00:00Z", false, 89, "soon"],
  ])("at %s", (_label, now, expired, days, flag) => {
    const at = new Date(now);
    expect(isExpired(expiry, at)).toBe(expired);
    expect(daysUntilExpiry(expiry, at)).toBe(days);
    expect(expiryFlag(expiry, at)).toBe(flag);
  });

  it("cuts off at the start of the current UTC day", () => {
    expect(expiryCutoff(new Date("2026-12-06T17:30:00Z")).toISOString()).toBe(
      "2026-12-06T00:00:00.000Z",
    );
  });

  it("accepts ISO strings", () => {
    expect(
      isExpired("2026-12-05T00:00:00.000Z", new Date("2026-12-06T01:00:00Z")),
    ).toBe(true);
  });
});

describe("available stock", () => {
  const now = new Date("2026-12-06T10:00:00Z");
  const future = new Date("2027-01-01T00:00:00Z");
  const past = new Date("2026-12-01T00:00:00Z");

  it.each([
    [
      "active, unexpired",
      { stockStatus: "active", quantity: 5, expiry: future },
      true,
    ],
    [
      "active, expires today",
      {
        stockStatus: "active",
        quantity: 5,
        expiry: new Date("2026-12-06T00:00:00Z"),
      },
      true,
    ],
    [
      "active, expired",
      { stockStatus: "active", quantity: 5, expiry: past },
      false,
    ],
    [
      "active, split away",
      { stockStatus: "active", quantity: 0, expiry: future },
      false,
    ],
    [
      "reserved",
      { stockStatus: "reserved", quantity: 5, expiry: future },
      false,
    ],
    [
      "discarded",
      { stockStatus: "discarded", quantity: 5, expiry: future },
      false,
    ],
    ["donated", { stockStatus: "donated", quantity: 5, expiry: future }, false],
  ])("%s -> %s", (_label, row, available) => {
    expect(isAvailableStock(row, now)).toBe(available);
  });

  it("sums available quantity per key", () => {
    const rows = [
      { key: 1, stockStatus: "active", quantity: 5, expiry: future },
      { key: 1, stockStatus: "active", quantity: 7, expiry: future },
      { key: 1, stockStatus: "active", quantity: 50, expiry: past },
      { key: 2, stockStatus: "reserved", quantity: 9, expiry: future },
    ];
    const totals = availableQuantityBy(rows, (row) => row.key, now);
    expect(totals.get(1)).toBe(12);
    expect(totals.has(2)).toBe(false);
  });

  it.each([
    [0, 10, "out"],
    [5, 10, "low"],
    [10, 10, "low"],
    [11, 10, "ok"],
    [0, 0, "out"],
  ] as const)("stockLevel(%i, %i) -> %s", (available, fallBelow, level) => {
    expect(stockLevel(available, fallBelow)).toBe(level);
  });
});
