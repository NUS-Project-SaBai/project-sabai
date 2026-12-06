import { defineMachine } from "@/lib/machines/machine";

/**
 * The universal search box: what is typed, what the shown results were
 * computed from, and which result is highlighted.
 *
 * - `typing`: the box changed and the debounce has not settled, so the list
 *   on screen is still for `settledQuery`. Enter or the arrows settle it
 *   first, so they act on the CURRENT text, never on the previous results
 *   (typing "Nok" fast into an empty box must not open the top recent patient).
 * - `settled`: the list on screen is for `query`.
 *
 * The highlight is a result's key (`patient-12`, `page-/vitals`), not a row
 * index, so a background refetch that reorders rows cannot move it onto a
 * different patient. `null` means "the default": the first result.
 */
export type SearchState =
  | {
      kind: "typing";
      query: string;
      settledQuery: string;
      highlightKey: string | null;
    }
  | { kind: "settled"; query: string; highlightKey: string | null };

export type SearchEvent =
  | { type: "typed"; query: string }
  /** The debounce fired. */
  | { type: "settled" }
  /** The pointer moved onto a result. */
  | { type: "highlighted"; key: string }
  /**
   * Arrow keys. `keys` are the results for the CURRENT text and `active` the
   * one highlighted now (see `activeKey`); moving also settles.
   */
  | {
      type: "moved";
      delta: 1 | -1;
      keys: readonly string[];
      active: string | null;
    };

export const searchMachine = defineMachine<SearchState, SearchEvent>({
  initial: { kind: "settled", query: "", highlightKey: null },
  transition(state, event) {
    switch (event.type) {
      case "typed": {
        if (event.query === state.query) return state;
        const settled = settledQuery(state);
        // Typed back to what is on screen: nothing to wait for.
        return event.query === settled
          ? { kind: "settled", query: event.query, highlightKey: null }
          : {
              kind: "typing",
              query: event.query,
              settledQuery: settled,
              highlightKey: null,
            };
      }
      case "settled":
        return state.kind === "typing"
          ? {
              kind: "settled",
              query: state.query,
              highlightKey: state.highlightKey,
            }
          : state;
      case "highlighted":
        return event.key === state.highlightKey
          ? state
          : { ...state, highlightKey: event.key };
      case "moved": {
        const { keys, active, delta } = event;
        if (keys.length === 0) {
          return state.kind === "typing"
            ? { kind: "settled", query: state.query, highlightKey: null }
            : state;
        }
        const index = active === null ? -1 : keys.indexOf(active);
        const next =
          index < 0
            ? delta > 0
              ? 0
              : keys.length - 1
            : (index + delta + keys.length) % keys.length;
        return {
          kind: "settled",
          query: state.query,
          highlightKey: keys[next],
        };
      }
    }
  },
});

/** The text the results on screen were computed from. */
export function settledQuery(state: SearchState): string {
  return state.kind === "typing" ? state.settledQuery : state.query;
}

/**
 * The highlighted result among `keys`: the chosen one while it is still
 * listed, else the first (or none when `defaultToFirst` is false, e.g. while
 * the recent patients are still loading).
 */
export function activeKey(
  state: SearchState,
  keys: readonly string[],
  defaultToFirst = true,
): string | null {
  if (state.highlightKey !== null && keys.includes(state.highlightKey)) {
    return state.highlightKey;
  }
  return defaultToFirst ? (keys[0] ?? null) : null;
}
