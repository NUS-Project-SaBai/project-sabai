import { defineMachine } from "./machine";

/**
 * A table row edited in place, with its own delete confirmation.
 *
 *   view ─edit─▶ editing ─save─▶ saving ─saved─▶ view
 *    │             ▲ └cancel─▶ view   │ └invalid / saveFailed─▶ editing (values kept)
 *    │             └──────────────────┘
 *    └requestDelete─▶ confirmDelete ─confirm─▶ deleting ─deleted / deleteFailed─▶ view
 *                         └cancel─▶ view
 *
 * `saving` covers validation and the request, so a second click cannot send
 * a second update, and Cancel cannot throw away edits the server may still
 * reject. `deleting` cannot be dismissed: the request is already sent.
 */
export type InlineEditState =
  | { kind: "view" }
  | { kind: "editing" }
  | { kind: "saving" }
  | { kind: "confirmDelete" }
  | { kind: "deleting" };

export type InlineEditEvent =
  | { type: "edit" }
  | { type: "cancel" }
  | { type: "save" }
  /** Validation failed; errors show under the fields. */
  | { type: "invalid" }
  | { type: "saved" }
  | { type: "saveFailed" }
  | { type: "requestDelete" }
  | { type: "confirm" }
  | { type: "deleted" }
  | { type: "deleteFailed" };

const VIEW: InlineEditState = { kind: "view" };
const EDITING: InlineEditState = { kind: "editing" };

export const inlineEditMachine = defineMachine<
  InlineEditState,
  InlineEditEvent
>({
  initial: VIEW,
  transition(state, event) {
    switch (state.kind) {
      case "view":
        if (event.type === "edit") return EDITING;
        if (event.type === "requestDelete") return { kind: "confirmDelete" };
        return state;
      case "editing":
        if (event.type === "cancel") return VIEW;
        if (event.type === "save") return { kind: "saving" };
        return state;
      case "saving":
        if (event.type === "saved") return VIEW;
        if (event.type === "invalid" || event.type === "saveFailed") {
          return EDITING;
        }
        return state;
      case "confirmDelete":
        if (event.type === "cancel") return VIEW;
        if (event.type === "confirm") return { kind: "deleting" };
        return state;
      case "deleting":
        if (event.type === "deleted" || event.type === "deleteFailed") {
          return VIEW;
        }
        return state;
    }
  },
});

/** The row shows its form (and Save/Cancel). */
export const isInlineEditing = (state: InlineEditState): boolean =>
  state.kind === "editing" || state.kind === "saving";

/** The delete confirmation is open. */
export const isConfirmingDelete = (state: InlineEditState): boolean =>
  state.kind === "confirmDelete" || state.kind === "deleting";
