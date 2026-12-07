import { useCallback, useReducer } from "react";

/**
 * An explicit state machine: a closed set of states (a discriminated union),
 * a closed set of events, and one pure transition function between them.
 *
 * Conventions (docs/_docs/06-state-machines.md):
 * - `transition` is pure and total. An event that does not apply to the
 *   current state returns the SAME state object, so callers and tests can
 *   tell "ignored" from "moved" with `===`.
 * - Data that only makes sense in one state lives on that state's variant,
 *   so impossible combinations (open with no item, saving while idle) cannot
 *   be written down.
 * - Side effects (requests, toasts, navigation) stay outside: the component
 *   runs them and reports the outcome back as an event.
 */
export interface Machine<State, Event> {
  /** Initial state, or a factory for one (e.g. derived from props). */
  initial: State | (() => State);
  transition: (state: State, event: Event) => State;
}

/** Declares a machine; only gives the object its type. */
export function defineMachine<State, Event>(
  machine: Machine<State, Event>,
): Machine<State, Event> {
  return machine;
}

/** Runs events through a machine from its initial state, e.g. in tests. */
export function runMachine<State, Event>(
  machine: Machine<State, Event>,
  events: readonly Event[],
  from: State = initialState(machine),
): State {
  return events.reduce(machine.transition, from);
}

function initialState<State, Event>(machine: Machine<State, Event>): State {
  return typeof machine.initial === "function"
    ? (machine.initial as () => State)()
    : machine.initial;
}

/**
 * Binds a machine to a component with `useReducer`. Returns the current
 * state and a stable `send`.
 *
 * @param initial overrides the machine's initial state (e.g. from props).
 */
export function useMachine<State, Event>(
  machine: Machine<State, Event>,
  initial?: State | (() => State),
): [State, (event: Event) => void] {
  const [state, dispatch] = useReducer(machine.transition, undefined, () =>
    initial === undefined
      ? initialState(machine)
      : typeof initial === "function"
        ? (initial as () => State)()
        : initial,
  );
  const send = useCallback((event: Event) => dispatch(event), []);
  return [state, send];
}
