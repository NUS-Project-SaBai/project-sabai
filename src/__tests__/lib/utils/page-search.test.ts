import { searchPages } from "@/lib/utils/page-search";

const names = (query: string) => searchPages(query).map((page) => page.name);

describe("searchPages", () => {
  it("matches page names by prefix", () => {
    expect(names("vit")[0]).toBe("Vitals");
    expect(names("ord")[0]).toBe("Orders");
  });

  it("matches clinical keywords", () => {
    expect(names("bp")).toContain("Vitals");
    expect(names("glasses")).toContain("Vision");
    expect(names("dispense")).toContain("Orders");
  });

  it("finds pages that are not in the sidebar", () => {
    expect(names("village")).toContain("Village codes");
    expect(names("brand")).toContain("Medication brands");
  });

  it("forgives typos in longer words only", () => {
    expect(names("vitls")).toContain("Vitals");
    expect(names("bq")).toEqual([]);
  });

  it("returns nothing for an empty query", () => {
    expect(searchPages("  ")).toEqual([]);
  });
});
