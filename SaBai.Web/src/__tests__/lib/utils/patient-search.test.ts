import { describe, expect, it } from "vitest";
import { createPatientSearch } from "@/lib/utils/patient-search";

const patients = [
  {
    id: "a",
    name: "Alice Tan",
    identificationNumber: "S123",
    villageCode: "PC",
    displayId: "PC0012",
  },
  {
    id: "b",
    name: "Bob Lim",
    identificationNumber: null,
    villageCode: "PC",
    displayId: "PC0120",
  },
];

describe("createPatientSearch", () => {
  const search = createPatientSearch(patients);

  it("returns nothing for an empty query", () => {
    expect(search("  ")).toEqual([]);
  });

  it.each(["PC0012", "PC12", "0012", "12"])(
    "finds a patient by code %s",
    (query) => {
      expect(search(query)[0]?.id).toBe("a");
    },
  );

  it("finds a patient by name", () => {
    expect(search("bob")[0]?.id).toBe("b");
  });
});
