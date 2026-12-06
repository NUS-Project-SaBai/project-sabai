import { runMachine } from "@/lib/machines/machine";
import {
  canCloseDialog,
  canSubmitDialog,
  hasChanges,
  saveDialogMachine,
  type SaveDialogEvent,
  type SaveDialogState,
} from "@/lib/machines/saveDialog";

const closed: SaveDialogState = { kind: "closed" };
const open: SaveDialogState = { kind: "open" };
const saving: SaveDialogState = { kind: "saving" };

describe("saveDialogMachine", () => {
  it.each<[string, SaveDialogState, SaveDialogEvent[], SaveDialogState]>([
    ["open", closed, [{ type: "open" }], open],
    ["close", open, [{ type: "close" }], closed],
    ["submit", open, [{ type: "submit" }], saving],
    ["succeeded", saving, [{ type: "succeeded" }], closed],
    ["failed keeps it open", saving, [{ type: "failed" }], open],
    [
      "success reported without a submit",
      open,
      [{ type: "succeeded" }],
      closed,
    ],
  ])("%s", (_name, from, events, to) => {
    expect(runMachine(saveDialogMachine, events, from)).toEqual(to);
  });

  it.each<[string, SaveDialogState, SaveDialogEvent]>([
    ["close while saving", saving, { type: "close" }],
    ["a second submit", saving, { type: "submit" }],
    ["submit while closed", closed, { type: "submit" }],
    ["failed while open", open, { type: "failed" }],
  ])("ignores: %s", (_name, from, event) => {
    expect(saveDialogMachine.transition(from, event)).toBe(from);
  });

  it("blocks closing and submitting while saving", () => {
    expect(canCloseDialog(saving)).toBe(false);
    expect(canSubmitDialog(saving)).toBe(false);
    expect(canCloseDialog(open)).toBe(true);
    expect(canSubmitDialog(open)).toBe(true);
  });
});

describe("hasChanges", () => {
  it("compares values deeply, ignoring absent and undefined fields alike", () => {
    expect(hasChanges({ a: "x", b: true }, { a: "x", b: true })).toBe(false);
    expect(hasChanges({ a: "x", b: undefined }, { a: "x" })).toBe(false);
    expect(hasChanges({ a: "y" }, { a: "x" })).toBe(true);
    expect(hasChanges({ a: [1, 2] }, { a: [1, 2] })).toBe(false);
  });
});
