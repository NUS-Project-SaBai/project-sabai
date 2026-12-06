import { runMachine } from "@/lib/machines/machine";
import {
  shellOverlayMachine,
  type ShellOverlayEvent,
  type ShellOverlayState,
} from "@/lib/machines/shellOverlay";

const none: ShellOverlayState = { kind: "none" };
const nav: ShellOverlayState = { kind: "nav" };
const search: ShellOverlayState = { kind: "search" };

describe("shellOverlayMachine", () => {
  it.each<[string, ShellOverlayState, ShellOverlayEvent, ShellOverlayState]>([
    ["opens the navigation", none, { type: "openNav" }, nav],
    ["opens the search", none, { type: "openSearch" }, search],
    ["closes the navigation", nav, { type: "closed", overlay: "nav" }, none],
    ["closes the search", search, { type: "closed", overlay: "search" }, none],
  ])("%s", (_name, from, event, to) => {
    expect(shellOverlayMachine.transition(from, event)).toEqual(to);
  });

  it.each<[string, ShellOverlayState, ShellOverlayEvent]>([
    ["search over the navigation", nav, { type: "openSearch" }],
    ["navigation over the search", search, { type: "openNav" }],
    ["reopening the search", search, { type: "openSearch" }],
    ["closing the other overlay", search, { type: "closed", overlay: "nav" }],
    [
      "closing when nothing is open",
      none,
      { type: "closed", overlay: "search" },
    ],
  ])("ignores %s", (_name, from, event) => {
    expect(shellOverlayMachine.transition(from, event)).toBe(from);
  });

  it("starts with nothing open", () => {
    expect(runMachine(shellOverlayMachine, [])).toEqual(none);
  });
});
