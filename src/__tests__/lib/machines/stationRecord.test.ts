import { runMachine } from "@/lib/machines/machine";
import {
  canSubmit,
  fieldsEditedSince,
  sameFormValue,
  saveModeFor,
  stationRecordInitial,
  stationRecordMachine,
  stationRecordTransition,
  type StationRecordEvent,
  type StationRecordState,
} from "@/lib/machines/stationRecord";

type Rec = { id: number; note: string };
type Values = { note: string };
type State = StationRecordState<Rec, Values>;
type Event = StationRecordEvent<Rec, Values>;

const saved: Rec = { id: 1, note: "saved" };
const values: Values = { note: "typed" };
const error = new Error("offline");
const run = (events: Event[], from: State = stationRecordInitial(null)) =>
  events.reduce<State>(stationRecordTransition, from);

describe("stationRecord machine", () => {
  test.each<[string, Event[], Partial<State>]>([
    ["starts idle with no record", [], { phase: "idle", record: null }],
    [
      "creates when nothing is saved yet",
      [{ type: "submit", values }],
      { phase: "saving", mode: "create", submitted: values },
    ],
    [
      "holds the saved record after a save",
      [
        { type: "submit", values },
        { type: "saved", record: saved },
      ],
      { phase: "idle", record: saved },
    ],
    [
      "updates once a record exists",
      [
        { type: "submit", values },
        { type: "saved", record: saved },
        { type: "submit", values },
      ],
      { phase: "saving", mode: "update", record: saved },
    ],
    [
      "keeps the failure until the next submit",
      [
        { type: "submit", values },
        { type: "failed", error },
      ],
      { phase: "failed", mode: "create", error },
    ],
    [
      "retries from a failure",
      [
        { type: "submit", values },
        { type: "failed", error },
        { type: "submit", values },
      ],
      { phase: "saving", mode: "create" },
    ],
    [
      "picks up a record someone else created, then updates it",
      [
        { type: "submit", values },
        { type: "failed", error },
        { type: "loaded", record: saved },
        { type: "submit", values },
      ],
      { phase: "saving", mode: "update", record: saved },
    ],
  ])("%s", (_name, events, expected) => {
    expect(run(events)).toMatchObject(expected);
  });

  test("ignores a second submit while saving (no double save)", () => {
    const saving = run([{ type: "submit", values }]);
    expect(stationRecordTransition(saving, { type: "submit", values })).toBe(
      saving,
    );
    expect(canSubmit(saving)).toBe(false);
  });

  test("ignores outcomes when nothing is saving, and a reload of the same record", () => {
    const idle = stationRecordInitial<Rec, Values>(saved);
    expect(
      stationRecordTransition(idle, { type: "saved", record: saved }),
    ).toBe(idle);
    expect(stationRecordTransition(idle, { type: "failed", error })).toBe(idle);
    expect(
      stationRecordTransition(idle, { type: "loaded", record: saved }),
    ).toBe(idle);
    expect(canSubmit(idle)).toBe(true);
  });

  test("a reload during a save keeps saving", () => {
    const saving = run([{ type: "submit", values }]);
    expect(
      stationRecordTransition(saving, { type: "loaded", record: saved }),
    ).toMatchObject({ phase: "saving", mode: "create", record: saved });
  });

  test("is exported as a machine", () => {
    expect(
      runMachine(stationRecordMachine, [{ type: "submit", values: {} }]),
    ).toMatchObject({ phase: "saving", mode: "create" });
    expect(saveModeFor(null)).toBe("create");
    expect(saveModeFor(saved)).toBe("update");
  });
});

describe("form value comparison", () => {
  test.each<[unknown, unknown, boolean]>([
    ["", null, true],
    [undefined, "", true],
    ["72", 72, true],
    [72, "72.5", false],
    ["a", "a", true],
    ["a", "b", false],
    [[{ x: "" }], [{ x: null }], true],
    [[1], [1, 2], false],
    [{ a: 1, b: "" }, { a: 1 }, true],
    [new Date(0), new Date(0), true],
    [new Date(0), new Date(1), false],
    [true, false, false],
    [false, null, false],
  ])("sameFormValue(%j, %j) is %s", (a, b, expected) => {
    expect(sameFormValue(a, b)).toBe(expected);
  });

  test("lists the fields typed into while a save was in flight", () => {
    const submitted = { height: "170", weight: "", notes: ["a"] };
    expect(
      fieldsEditedSince(submitted, { ...submitted, weight: "65" }),
    ).toEqual(["weight"]);
    expect(fieldsEditedSince(submitted, { ...submitted })).toEqual([]);
  });
});
