import { act, renderHook } from "@testing-library/react";
import { defineMachine, runMachine, useMachine } from "@/lib/machines/machine";

type State = { kind: "off" } | { kind: "on"; presses: number };
type Event = { type: "toggle" } | { type: "press" };

const light = defineMachine<State, Event>({
  initial: { kind: "off" },
  transition(state, event) {
    if (event.type === "toggle") {
      return state.kind === "off"
        ? { kind: "on", presses: 0 }
        : { kind: "off" };
    }
    return state.kind === "on"
      ? { ...state, presses: state.presses + 1 }
      : state;
  },
});

describe("machine helpers", () => {
  it("runs events from the initial state", () => {
    expect(runMachine(light, [{ type: "toggle" }, { type: "press" }])).toEqual({
      kind: "on",
      presses: 1,
    });
  });

  it("returns the same state for events that do not apply", () => {
    const off = { kind: "off" } as const;
    expect(light.transition(off, { type: "press" })).toBe(off);
  });

  it("binds a machine to a component with a stable send", () => {
    const { result } = renderHook(() => useMachine(light));
    const send = result.current[1];
    act(() => send({ type: "toggle" }));
    expect(result.current[0]).toEqual({ kind: "on", presses: 0 });
    expect(result.current[1]).toBe(send);
  });

  it("accepts an initial state override", () => {
    const { result } = renderHook(() =>
      useMachine(light, (): State => ({ kind: "on", presses: 5 })),
    );
    expect(result.current[0]).toEqual({ kind: "on", presses: 5 });
  });
});
