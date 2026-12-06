import { defineMachine } from "./machine";

/**
 * A dialog that saves (create, edit, delete, upload): the one close rule
 * every such dialog follows.
 *
 *   closed ─open─▶ open ─submit─▶ saving ─succeeded─▶ closed
 *                   │ ▲              └failed─▶ open (input kept, error shown)
 *                   └─close─▶ closed
 *
 * While `saving`, closing (Esc, outside click, close button, Cancel) and
 * submitting again are blocked: the request's outcome always lands on the
 * dialog that sent it, and a double click sends one request.
 *
 * A dialog that its parent mounts only while open starts in `open` and asks
 * the parent to unmount it when it reaches `closed`.
 */
export type SaveDialogState =
  | { kind: "closed" }
  | { kind: "open" }
  | { kind: "saving" };

export type SaveDialogEvent =
  | { type: "open" }
  | { type: "close" }
  | { type: "submit" }
  | { type: "succeeded" }
  | { type: "failed" };

const CLOSED: SaveDialogState = { kind: "closed" };
const OPEN: SaveDialogState = { kind: "open" };

export const saveDialogMachine = defineMachine<
  SaveDialogState,
  SaveDialogEvent
>({
  initial: CLOSED,
  transition(state, event) {
    switch (state.kind) {
      case "closed":
        return event.type === "open" ? OPEN : state;
      case "open":
        if (event.type === "close") return CLOSED;
        if (event.type === "submit") return { kind: "saving" };
        // A form may report success without having reported the submit.
        if (event.type === "succeeded") return CLOSED;
        return state;
      case "saving":
        if (event.type === "succeeded") return CLOSED;
        if (event.type === "failed") return OPEN;
        return state;
    }
  },
});

/** Starts open, for a dialog its parent mounts only while open. */
export const OPEN_DIALOG: SaveDialogState = OPEN;

export const canCloseDialog = (state: SaveDialogState): boolean =>
  state.kind !== "saving";

export const canSubmitDialog = (state: SaveDialogState): boolean =>
  state.kind === "open";

export const isDialogSaving = (state: SaveDialogState): boolean =>
  state.kind === "saving";

/** The one message for a save that would change nothing. */
export const NOTHING_CHANGED_MESSAGE = "No form field changed!";

/**
 * Whether form values differ from the values the form started from (deep,
 * so editing a field and changing it back counts as unchanged).
 */
export function hasChanges(values: unknown, initial: unknown): boolean {
  return !isEqual(values, initial);
}

function isEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  if (
    typeof a !== "object" ||
    typeof b !== "object" ||
    a === null ||
    b === null ||
    Array.isArray(a) !== Array.isArray(b)
  ) {
    return false;
  }
  const aKeys = Object.keys(a).filter(
    (key) => (a as Record<string, unknown>)[key] !== undefined,
  );
  const bKeys = Object.keys(b).filter(
    (key) => (b as Record<string, unknown>)[key] !== undefined,
  );
  return (
    aKeys.length === bKeys.length &&
    aKeys.every((key) =>
      isEqual(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
    )
  );
}
