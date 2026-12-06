import { defineMachine } from "@/lib/machines/machine";

/**
 * The app shell's overlays: at most one of the phone navigation sheet and
 * the search dialog is open, and neither opens over the other.
 */
export type ShellOverlayState =
  | { kind: "none" }
  | { kind: "nav" }
  | { kind: "search" };

export type ShellOverlayEvent =
  | { type: "openNav" }
  | { type: "openSearch" }
  /** An overlay closed itself (Esc, outside click, navigation). */
  | { type: "closed"; overlay: "nav" | "search" };

export const shellOverlayMachine = defineMachine<
  ShellOverlayState,
  ShellOverlayEvent
>({
  initial: { kind: "none" },
  transition(state, event) {
    switch (state.kind) {
      case "none":
        if (event.type === "openNav") return { kind: "nav" };
        if (event.type === "openSearch") return { kind: "search" };
        return state;
      case "nav":
      case "search":
        return event.type === "closed" && event.overlay === state.kind
          ? { kind: "none" }
          : state;
    }
  },
});
