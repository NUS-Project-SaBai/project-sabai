import {
  parsePatientId,
  patientRecordView,
} from "@/lib/machines/patientRecord";

const ready = { isReady: true, id: "12" };
const patient = { id: 12, name: "Nok" };
const loaded = { data: patient, isError: false };

describe("parsePatientId", () => {
  it.each([
    ["12", 12],
    ["0012", 12],
    ["2147483647", 2147483647],
  ])("reads %s", (raw, id) => {
    expect(parsePatientId(raw)).toBe(id);
  });

  it.each([
    undefined,
    ["1", "2"],
    "",
    "abc",
    "0",
    "-1",
    "12abc",
    "1e3",
    "1.5",
    " 12",
    "2147483648",
    "99999999999",
  ])("rejects %j", (raw) => {
    expect(parsePatientId(raw)).toBeNull();
  });
});

describe("patientRecordView", () => {
  it("waits for the router", () => {
    expect(
      patientRecordView({ isReady: false, id: undefined }, loaded),
    ).toEqual({ kind: "routing" });
  });

  it("explains an id that is not a patient id", () => {
    expect(
      patientRecordView(
        { isReady: true, id: "abc" },
        { data: undefined, isError: false },
      ),
    ).toEqual({ kind: "invalidId", raw: "abc" });
  });

  it.each([
    [
      "loading",
      { data: undefined, isError: false },
      { kind: "loading", id: 12 },
    ],
    [
      "no such patient",
      { data: null, isError: false },
      { kind: "notFound", id: 12 },
    ],
    [
      "a NOT_FOUND error",
      {
        data: undefined,
        isError: true,
        error: { data: { code: "NOT_FOUND" } },
      },
      { kind: "notFound", id: 12 },
    ],
    [
      "a failed load",
      { data: undefined, isError: true, error: "offline" },
      { kind: "error", id: 12, error: "offline" },
    ],
    ["found", loaded, { kind: "found", id: 12, patient }],
    [
      "found with a failed refresh",
      { data: patient, isError: true, error: "offline" },
      { kind: "found", id: 12, patient, refreshError: "offline" },
    ],
  ])("%s", (_name, query, view) => {
    expect(patientRecordView(ready, query)).toEqual(view);
  });
});
