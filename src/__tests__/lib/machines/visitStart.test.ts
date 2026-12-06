import { runMachine } from "@/lib/machines/machine";
import {
  activeVisitPatientId,
  canCancelVisitStart,
  isVisitStartBusy,
  visitConfirmation,
  visitStartMachine,
  type VisitStartEvent,
  type VisitStartState,
} from "@/lib/machines/visitStart";

const DATE = new Date("2026-10-24T08:30:00");
const idle = (startedIds: number[] = []): VisitStartState => ({
  phase: { kind: "idle" },
  startedIds,
});
const at = (phase: VisitStartState["phase"]): VisitStartState => ({
  phase,
  startedIds: [],
});
const checking = at({ kind: "checking", patientId: 1 });
const confirming = at({
  kind: "confirming",
  patientId: 1,
  existingVisitDate: DATE,
});
const creating = at({ kind: "creating", patientId: 1, confirmation: null });
const creatingConfirmed = at({
  kind: "creating",
  patientId: 1,
  confirmation: { patientId: 1, existingVisitDate: DATE },
});

describe("visitStartMachine", () => {
  it.each<[string, VisitStartState, VisitStartEvent[], VisitStartState]>([
    ["start", idle(), [{ type: "start", patientId: 1 }], checking],
    [
      "no recent visit",
      checking,
      [{ type: "checked", hasRecentVisit: false, existingVisitDate: null }],
      creating,
    ],
    [
      "recent visit",
      checking,
      [{ type: "checked", hasRecentVisit: true, existingVisitDate: DATE }],
      confirming,
    ],
    ["confirm", confirming, [{ type: "confirm" }], creatingConfirmed],
    ["cancel", confirming, [{ type: "cancel" }], idle()],
    ["succeeded", creating, [{ type: "succeeded" }], idle([1])],
    ["failed", creatingConfirmed, [{ type: "failed" }], idle()],
    [
      "full confirmed run",
      idle(),
      [
        { type: "start", patientId: 1 },
        { type: "checked", hasRecentVisit: true, existingVisitDate: DATE },
        { type: "confirm" },
        { type: "succeeded" },
      ],
      idle([1]),
    ],
  ])("%s", (_name, from, events, to) => {
    expect(runMachine(visitStartMachine, events, from)).toEqual(to);
  });

  it.each<[string, VisitStartState, VisitStartEvent]>([
    [
      "a second start while checking",
      checking,
      { type: "start", patientId: 2 },
    ],
    [
      "a second start while creating",
      creating,
      { type: "start", patientId: 2 },
    ],
    ["cancel while creating", creatingConfirmed, { type: "cancel" }],
    ["cancel while checking", checking, { type: "cancel" }],
    ["confirm while idle", idle(), { type: "confirm" }],
    ["succeeded while confirming", confirming, { type: "succeeded" }],
    [
      "checked while idle",
      idle(),
      { type: "checked", hasRecentVisit: false, existingVisitDate: null },
    ],
  ])("ignores: %s", (_name, from, event) => {
    expect(visitStartMachine.transition(from, event)).toBe(from);
  });

  it("only lets an unanswered confirmation be cancelled", () => {
    expect(canCancelVisitStart(confirming)).toBe(true);
    expect(canCancelVisitStart(creatingConfirmed)).toBe(false);
    expect(canCancelVisitStart(checking)).toBe(false);
  });

  it("keeps the confirmation open while the confirmed visit is created", () => {
    expect(visitConfirmation(confirming)).toEqual({
      patientId: 1,
      existingVisitDate: DATE,
    });
    expect(visitConfirmation(creatingConfirmed)).toEqual({
      patientId: 1,
      existingVisitDate: DATE,
    });
    expect(visitConfirmation(creating)).toBeNull();
  });

  it("is busy, for one patient, from the check until it settles", () => {
    expect(isVisitStartBusy(idle())).toBe(false);
    expect(isVisitStartBusy(checking)).toBe(true);
    expect(activeVisitPatientId(creating)).toBe(1);
    expect(activeVisitPatientId(idle())).toBeNull();
  });
});
