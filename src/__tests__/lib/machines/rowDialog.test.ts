import { runMachine } from "@/lib/machines/machine";
import {
  openRowId,
  rowDialogMachine,
  type RowDialogState,
} from "@/lib/machines/rowDialog";

type Mode = "edit" | "delete";
const machine = rowDialogMachine<Mode>();
const closed: RowDialogState<Mode> = { kind: "closed" };

describe("rowDialogMachine", () => {
  it("starts closed", () => {
    expect(runMachine(machine, [])).toEqual(closed);
  });

  it.each([
    [[{ type: "create" }], { kind: "create" }],
    [[{ type: "open", mode: "edit", id: 3 }], { kind: "edit", id: 3 }],
    [[{ type: "open", mode: "delete", id: 4 }], { kind: "delete", id: 4 }],
    [[{ type: "create" }, { type: "close" }], { kind: "closed" }],
    [
      [{ type: "open", mode: "edit", id: 3 }, { type: "close" }],
      { kind: "closed" },
    ],
  ] as const)("%j -> %j", (events, expected) => {
    expect(runMachine(machine, events)).toEqual(expected);
  });

  it.each([
    ["create while editing", { kind: "edit", id: 1 }, { type: "create" }],
    [
      "open another row while editing",
      { kind: "edit", id: 1 },
      { type: "open", mode: "delete", id: 2 },
    ],
    [
      "open a row while creating",
      { kind: "create" },
      { type: "open", mode: "edit", id: 2 },
    ],
    ["close while closed", closed, { type: "close" }],
  ] as const)("ignores %s (same state)", (_label, from, event) => {
    const state = from as RowDialogState<Mode>;
    expect(machine.transition(state, event)).toBe(state);
  });

  it("reports the open row for a mode", () => {
    expect(openRowId<Mode>({ kind: "edit", id: 7 }, "edit")).toBe(7);
    expect(openRowId<Mode>({ kind: "edit", id: 7 }, "delete")).toBeNull();
    expect(openRowId<Mode>({ kind: "create" }, "edit")).toBeNull();
    expect(openRowId<Mode>(closed, "edit")).toBeNull();
  });
});
