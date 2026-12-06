import { defineMachine } from "@/lib/machines/machine";

/**
 * Saving a station's record for a visit (vitals, vision, dental) or a consult.
 *
 * Loading is not part of this machine: the record query is rendered with
 * `QueryStateView` (pending / error with retry / ready), so a failed load is
 * never shown as a blank "new record" form. Once loaded, the form holds
 * `record` (`null` = nothing saved yet, so saving creates it) and the save
 * cycle runs here:
 *
 * ```
 * idle ──submit──▶ saving ──saved──▶ idle (record = what was saved)
 *  ▲                 │
 *  └──── submit ── failed ◀──failed──┘
 * ```
 *
 * - `submit` while `saving` is ignored, so a second Ctrl+S or click cannot
 *   send the record twice.
 * - `loaded` (a newer copy from the query, e.g. after a refetch or a
 *   conflict) replaces `record` in any phase without changing the phase.
 */
export type SaveMode = "create" | "update";

export type StationRecordState<R, V> =
  | { phase: "idle"; record: R | null }
  | { phase: "saving"; record: R | null; mode: SaveMode; submitted: V }
  | { phase: "failed"; record: R | null; mode: SaveMode; error: unknown };

export type StationRecordEvent<R, V> =
  /** The record query returned this record (`null`: none saved yet). */
  | { type: "loaded"; record: R | null }
  /** The user saved these form values. */
  | { type: "submit"; values: V }
  /** The server stored the record; `record` is what the form now holds. */
  | { type: "saved"; record: R | null }
  | { type: "failed"; error: unknown };

export function stationRecordInitial<R, V>(
  record: R | null,
): StationRecordState<R, V> {
  return { phase: "idle", record };
}

export function stationRecordTransition<R, V>(
  state: StationRecordState<R, V>,
  event: StationRecordEvent<R, V>,
): StationRecordState<R, V> {
  if (event.type === "loaded") {
    return event.record === state.record
      ? state
      : { ...state, record: event.record };
  }
  switch (state.phase) {
    case "idle":
    case "failed":
      if (event.type !== "submit") return state;
      return {
        phase: "saving",
        record: state.record,
        mode: saveModeFor(state.record),
        submitted: event.values,
      };
    case "saving":
      if (event.type === "saved")
        return { phase: "idle", record: event.record };
      if (event.type === "failed") {
        return {
          phase: "failed",
          record: state.record,
          mode: state.mode,
          error: event.error,
        };
      }
      // A second submit while the first is in flight.
      return state;
  }
}

export const stationRecordMachine = defineMachine<
  StationRecordState<unknown, unknown>,
  StationRecordEvent<unknown, unknown>
>({
  initial: stationRecordInitial(null),
  transition: stationRecordTransition,
});

/** Nothing saved yet creates the record; otherwise it is updated. */
export const saveModeFor = (record: unknown): SaveMode =>
  record == null ? "create" : "update";

/** Whether a save may start: never while one is in flight. */
export const canSubmit = (state: { phase: string }) => state.phase !== "saving";

/** What the save bar says about the last save. */
export type SaveStatus = "idle" | "saving" | "failed";
export const saveStatus = (state: { phase: SaveStatus }): SaveStatus =>
  state.phase;

const isBlank = (value: unknown) =>
  value === null || value === undefined || value === "";

/**
 * Whether two form values mean the same thing. Blank (`""`, `null`,
 * `undefined`) is one value, so clearing a field that was never filled is not
 * a change; a number typed into a field (`"72"`) equals the stored number
 * (`72`); arrays, objects and dates compare by content.
 */
export function sameFormValue(a: unknown, b: unknown): boolean {
  if (isBlank(a) || isBlank(b)) return isBlank(a) && isBlank(b);
  if (Object.is(a, b)) return true;
  if (typeof a === "number" && typeof b === "string") return a === Number(b);
  if (typeof a === "string" && typeof b === "number") return Number(a) === b;
  if (a instanceof Date || b instanceof Date) {
    return (
      a instanceof Date && b instanceof Date && a.getTime() === b.getTime()
    );
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((item, index) => sameFormValue(item, b[index]))
    );
  }
  if (typeof a === "object" && typeof b === "object") {
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
    return [...keys].every((key) => sameFormValue(left[key], right[key]));
  }
  return false;
}

/**
 * The top-level fields whose value changed between `submitted` (the values
 * sent with the save) and `current` (the form now): typed while the save was
 * in flight. After the save these keep what was typed instead of being reset
 * to what was saved.
 */
export function fieldsEditedSince<V extends object>(
  submitted: V,
  current: V,
): (keyof V & string)[] {
  return (Object.keys(current) as (keyof V & string)[]).filter(
    (key) => !sameFormValue(current[key], submitted[key]),
  );
}
