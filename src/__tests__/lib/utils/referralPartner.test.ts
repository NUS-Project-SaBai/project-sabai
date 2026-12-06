import { partnerHue, partnerHues } from "@/lib/utils/referralPartner";

describe("partnerHue", () => {
  it("steps round the colour wheel by the golden angle", () => {
    expect(partnerHue(0)).toBe(0);
    expect(partnerHue(1)).toBeCloseTo(137.508);
    // Wraps past 360°
    expect(partnerHue(3)).toBeCloseTo(52.524);
  });

  it("keeps the first ten hues at least 15° apart", () => {
    const hues = Array.from({ length: 10 }, (_, i) => partnerHue(i)).sort(
      (a, b) => a - b,
    );
    const gaps = hues.map((hue, i) => (hues[i + 1] ?? hues[0] + 360) - hue);
    expect(Math.min(...gaps)).toBeGreaterThan(15);
  });
});

describe("partnerHues", () => {
  const partner = (id: string, createdAt: string) => ({
    id,
    createdAt: new Date(createdAt),
  });

  it("gives hues in creation order, whatever order the partners come in", () => {
    const hues = partnerHues([
      partner("b", "2026-02-01"),
      partner("a", "2026-01-01"),
    ]);

    expect(hues.get("a")).toBe(partnerHue(0));
    expect(hues.get("b")).toBe(partnerHue(1));
  });

  it("keeps existing partners' hues when a new one is added", () => {
    const before = partnerHues([
      partner("a", "2026-01-01"),
      partner("b", "2026-02-01"),
    ]);
    const after = partnerHues([
      partner("c", "2026-03-01"),
      partner("a", "2026-01-01"),
      partner("b", "2026-02-01"),
    ]);

    expect(after.get("a")).toBe(before.get("a"));
    expect(after.get("b")).toBe(before.get("b"));
  });

  it("breaks creation-time ties by id, so the order is stable", () => {
    const hues = partnerHues([
      partner("b", "2026-01-01"),
      partner("a", "2026-01-01"),
    ]);

    expect(hues.get("a")).toBe(partnerHue(0));
    expect(hues.get("b")).toBe(partnerHue(1));
  });
});
