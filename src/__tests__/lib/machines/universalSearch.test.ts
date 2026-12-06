import { runMachine } from "@/lib/machines/machine";
import {
  activeKey,
  searchMachine,
  settledQuery,
  type SearchEvent,
  type SearchState,
} from "@/lib/machines/universalSearch";

const empty: SearchState = { kind: "settled", query: "", highlightKey: null };
const typing: SearchState = {
  kind: "typing",
  query: "Nok",
  settledQuery: "",
  highlightKey: null,
};
const settled: SearchState = {
  kind: "settled",
  query: "Nok",
  highlightKey: "patient-2",
};
const keys = ["page-/vitals", "patient-2", "patient-1"];

describe("searchMachine", () => {
  it.each<[string, SearchState, SearchEvent, SearchState]>([
    [
      "typing waits for the debounce",
      empty,
      { type: "typed", query: "Nok" },
      typing,
    ],
    [
      "typing resets the highlight",
      settled,
      { type: "typed", query: "No" },
      { kind: "typing", query: "No", settledQuery: "Nok", highlightKey: null },
    ],
    [
      "typing back to the shown text is settled",
      typing,
      { type: "typed", query: "" },
      empty,
    ],
    [
      "the debounce settles",
      typing,
      { type: "settled" },
      { kind: "settled", query: "Nok", highlightKey: null },
    ],
    [
      "the pointer highlights by key",
      typing,
      { type: "highlighted", key: "patient-1" },
      { ...typing, highlightKey: "patient-1" },
    ],
    [
      "down from the default first",
      empty,
      { type: "moved", delta: 1, keys, active: "page-/vitals" },
      { kind: "settled", query: "", highlightKey: "patient-2" },
    ],
    [
      "down with nothing highlighted goes to the first",
      empty,
      { type: "moved", delta: 1, keys, active: null },
      { kind: "settled", query: "", highlightKey: "page-/vitals" },
    ],
    [
      "up with nothing highlighted goes to the last",
      empty,
      { type: "moved", delta: -1, keys, active: null },
      { kind: "settled", query: "", highlightKey: "patient-1" },
    ],
    [
      "down wraps around",
      settled,
      { type: "moved", delta: 1, keys, active: "patient-1" },
      { ...settled, highlightKey: "page-/vitals" },
    ],
    [
      "moving while typing settles on the typed text",
      typing,
      { type: "moved", delta: 1, keys, active: "page-/vitals" },
      { kind: "settled", query: "Nok", highlightKey: "patient-2" },
    ],
    [
      "moving through nothing while typing settles",
      typing,
      { type: "moved", delta: 1, keys: [], active: null },
      { kind: "settled", query: "Nok", highlightKey: null },
    ],
  ])("%s", (_name, from, event, to) => {
    expect(searchMachine.transition(from, event)).toEqual(to);
  });

  it.each<[string, SearchState, SearchEvent]>([
    ["the same text", typing, { type: "typed", query: "Nok" }],
    ["settling when settled", settled, { type: "settled" }],
    ["the same highlight", settled, { type: "highlighted", key: "patient-2" }],
    [
      "moving through nothing",
      settled,
      { type: "moved", delta: 1, keys: [], active: null },
    ],
  ])("ignores %s", (_name, from, event) => {
    expect(searchMachine.transition(from, event)).toBe(from);
  });

  it("knows which text the results on screen came from", () => {
    expect(settledQuery(typing)).toBe("");
    expect(settledQuery(settled)).toBe("Nok");
    expect(
      settledQuery(
        runMachine(searchMachine, [
          { type: "typed", query: "N" },
          { type: "typed", query: "No" },
        ]),
      ),
    ).toBe("");
  });

  it("keeps a highlight by key while it is listed, else the first", () => {
    expect(activeKey(settled, keys)).toBe("patient-2");
    // A refetch reordered the rows: still the same patient.
    expect(activeKey(settled, ["patient-9", "patient-1", "patient-2"])).toBe(
      "patient-2",
    );
    expect(activeKey(settled, ["patient-1"])).toBe("patient-1");
    expect(activeKey(settled, [])).toBeNull();
    expect(activeKey(empty, keys, false)).toBeNull();
  });
});
