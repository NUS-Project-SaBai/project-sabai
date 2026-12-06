import { runMachine } from "@/lib/machines/machine";
import {
  consultEditorMachine,
  consultEditorTransition,
  editingConsultFor,
  leaveDecision,
  type ConsultEditorEvent,
  type ConsultEditorState,
} from "@/lib/machines/consultEditor";

type Consult = { id: number };
const a: Consult = { id: 1 };
const b: Consult = { id: 2 };
const run = (events: ConsultEditorEvent<Consult>[]) =>
  runMachine(consultEditorMachine, events) as ConsultEditorState<Consult>;

describe("consultEditor machine", () => {
  test.each<
    [string, ConsultEditorEvent<Consult>[], ConsultEditorState<Consult>]
  >([
    ["starts on a new consult", [], { mode: "new" }],
    [
      "edits a consult on its visit",
      [{ type: "edit", visitId: 10, consult: a }],
      { mode: "edit", visitId: 10, consult: a },
    ],
    [
      "moves to another consult",
      [
        { type: "edit", visitId: 10, consult: a },
        { type: "edit", visitId: 10, consult: b },
      ],
      { mode: "edit", visitId: 10, consult: b },
    ],
    [
      "returns to a new consult when done",
      [{ type: "edit", visitId: 10, consult: a }, { type: "done" }],
      { mode: "new" },
    ],
  ])("%s", (_name, events, expected) => {
    expect(run(events)).toEqual(expected);
  });

  test("ignores Edit on the consult already open, and done with nothing open", () => {
    const editing = run([{ type: "edit", visitId: 10, consult: a }]);
    expect(
      consultEditorTransition(editing, {
        type: "edit",
        visitId: 10,
        consult: a,
      }),
    ).toBe(editing);
    const fresh = run([]);
    expect(consultEditorTransition(fresh, { type: "done" })).toBe(fresh);
  });

  test("an edit only applies to the visit it started on", () => {
    const editing = run([{ type: "edit", visitId: 10, consult: a }]);
    expect(editingConsultFor(editing, 10)).toBe(a);
    expect(editingConsultFor(editing, 11)).toBeNull();
  });

  test.each([
    ["clean", "leave"],
    ["dirty", "confirm"],
    ["saving", "block"],
  ] as const)("leaving a %s form: %s", (draft, decision) => {
    expect(leaveDecision(draft)).toBe(decision);
  });
});
