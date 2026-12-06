import { defineMachine, type Machine } from "@/lib/machines/machine";

/**
 * Which dialog a list page has open: none, "create", or one row mode (edit,
 * delete, split...) for one row id. One dialog at a time, so "editing A while
 * deleting B" cannot be written down.
 *
 * The state holds the row's id, not a copy of the row: the page looks the
 * row up in its live query data on every render, so a dialog never shows (or
 * saves against) a stale copy. When the row is gone from the list, the page
 * shows that instead (see `RowGoneDialog`).
 */
export type RowDialogState<Mode extends string> =
  | { kind: "closed" }
  | { kind: "create" }
  | { kind: Mode; id: number };

export type RowDialogEvent<Mode extends string> =
  | { type: "create" }
  | { type: "open"; mode: Mode; id: number }
  | { type: "close" };

const CLOSED = { kind: "closed" } as const;

/**
 * Builds the machine for a page's row modes, e.g. `rowDialogMachine<"edit" |
 * "delete">()`. Opening is only possible from closed; close always closes.
 */
export function rowDialogMachine<Mode extends string>(): Machine<
  RowDialogState<Mode>,
  RowDialogEvent<Mode>
> {
  return defineMachine<RowDialogState<Mode>, RowDialogEvent<Mode>>({
    initial: CLOSED,
    transition(state, event) {
      switch (event.type) {
        case "create":
          return state.kind === "closed" ? { kind: "create" } : state;
        case "open":
          return state.kind === "closed"
            ? ({ kind: event.mode, id: event.id } as RowDialogState<Mode>)
            : state;
        case "close":
          return state.kind === "closed" ? state : CLOSED;
      }
    },
  });
}

/** The row id a dialog in `mode` is open for, or null. */
export function openRowId<Mode extends string>(
  state: RowDialogState<Mode>,
  mode: Mode,
): number | null {
  return state.kind === mode && "id" in state ? state.id : null;
}
