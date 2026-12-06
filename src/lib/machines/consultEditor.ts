import { defineMachine } from "@/lib/machines/machine";

/**
 * Which consult the doctor's form is on: a new one, or a saved one being
 * edited (who may edit, and until when, is decided by `PreviousConsults`
 * and enforced by `consultsRouter.update`).
 *
 * ```
 * new ──edit(consult)──▶ edit ──done (saved or cancelled)──▶ new
 *                        edit ──edit(other consult)──▶ edit
 * ```
 *
 * The edit belongs to the visit it started on: on another visit the form is
 * a new consult (`editingConsultFor`).
 *
 * Leaving the current form (Edit on a consult, Cancel, another visit) is
 * decided by `leaveDecision` from the form's draft: a clean form leaves, a
 * dirty one asks before discarding, a saving one stays until the save ends.
 */
export interface EditableConsultRef {
  id: number;
}

export type ConsultEditorState<C extends EditableConsultRef> =
  | { mode: "new" }
  | { mode: "edit"; visitId: number; consult: C };

export type ConsultEditorEvent<C extends EditableConsultRef> =
  | { type: "edit"; visitId: number; consult: C }
  /** The edit was saved or cancelled. */
  | { type: "done" };

export function consultEditorTransition<C extends EditableConsultRef>(
  state: ConsultEditorState<C>,
  event: ConsultEditorEvent<C>,
): ConsultEditorState<C> {
  switch (event.type) {
    case "edit":
      if (
        state.mode === "edit" &&
        state.visitId === event.visitId &&
        state.consult.id === event.consult.id
      )
        return state;
      return { mode: "edit", visitId: event.visitId, consult: event.consult };
    case "done":
      return state.mode === "new" ? state : { mode: "new" };
  }
}

export const consultEditorMachine = defineMachine<
  ConsultEditorState<EditableConsultRef>,
  ConsultEditorEvent<EditableConsultRef>
>({
  initial: { mode: "new" },
  transition: consultEditorTransition,
});

/** The consult being edited on `visitId`, or `null` for a new consult. */
export function editingConsultFor<C extends EditableConsultRef>(
  state: ConsultEditorState<C>,
  visitId: number,
): C | null {
  return state.mode === "edit" && state.visitId === visitId
    ? state.consult
    : null;
}

/** The form's unsaved work, as the page sees it when the user leaves. */
export type DraftStatus = "clean" | "dirty" | "saving";

/** Leave at once, ask before discarding the draft, or stay until it saves. */
export type LeaveDecision = "leave" | "confirm" | "block";

export function leaveDecision(draft: DraftStatus): LeaveDecision {
  switch (draft) {
    case "clean":
      return "leave";
    case "dirty":
      return "confirm";
    case "saving":
      return "block";
  }
}
