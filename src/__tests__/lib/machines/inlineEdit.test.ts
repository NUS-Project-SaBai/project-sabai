import { runMachine } from "@/lib/machines/machine";
import {
  inlineEditMachine,
  isConfirmingDelete,
  isInlineEditing,
  type InlineEditEvent,
  type InlineEditState,
} from "@/lib/machines/inlineEdit";

const view: InlineEditState = { kind: "view" };
const editing: InlineEditState = { kind: "editing" };
const saving: InlineEditState = { kind: "saving" };
const confirmDelete: InlineEditState = { kind: "confirmDelete" };
const deleting: InlineEditState = { kind: "deleting" };

describe("inlineEditMachine", () => {
  it.each<[string, InlineEditState, InlineEditEvent[], InlineEditState]>([
    ["edit", view, [{ type: "edit" }], editing],
    ["cancel", editing, [{ type: "cancel" }], view],
    ["save", editing, [{ type: "save" }], saving],
    ["invalid", saving, [{ type: "invalid" }], editing],
    ["saved", saving, [{ type: "saved" }], view],
    ["save failed keeps editing", saving, [{ type: "saveFailed" }], editing],
    ["ask to delete", view, [{ type: "requestDelete" }], confirmDelete],
    ["keep", confirmDelete, [{ type: "cancel" }], view],
    ["delete", confirmDelete, [{ type: "confirm" }], deleting],
    ["deleted", deleting, [{ type: "deleted" }], view],
    ["delete failed", deleting, [{ type: "deleteFailed" }], view],
  ])("%s", (_name, from, events, to) => {
    expect(runMachine(inlineEditMachine, events, from)).toEqual(to);
  });

  it.each<[string, InlineEditState, InlineEditEvent]>([
    ["a second save", saving, { type: "save" }],
    ["cancel while saving", saving, { type: "cancel" }],
    ["cancel while deleting", deleting, { type: "cancel" }],
    ["a second delete", deleting, { type: "confirm" }],
    ["delete while editing", editing, { type: "requestDelete" }],
    ["save while viewing", view, { type: "save" }],
  ])("ignores: %s", (_name, from, event) => {
    expect(inlineEditMachine.transition(from, event)).toBe(from);
  });

  it("shows the form while editing or saving, the dialog while confirming or deleting", () => {
    expect(isInlineEditing(saving)).toBe(true);
    expect(isInlineEditing(view)).toBe(false);
    expect(isConfirmingDelete(deleting)).toBe(true);
    expect(isConfirmingDelete(editing)).toBe(false);
  });
});
