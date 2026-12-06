/**
 * 360° divided by the golden ratio squared. Stepping round the colour wheel by
 * this much puts each new hue in the widest gap the earlier ones left, so
 * however many partners there are, their colours stay as far apart as they
 * can.
 */
const GOLDEN_ANGLE = 137.508;

/** The hue, in degrees, of the partner at this place in creation order. */
export function partnerHue(index: number) {
  return (index * GOLDEN_ANGLE) % 360;
}

/**
 * Each partner's hue, keyed by id. Hues follow creation order, so adding a
 * partner gives it a new colour without changing any existing partner's.
 */
export function partnerHues(
  partners: { id: string; createdAt: Date }[],
): Map<string, number> {
  const byCreation = [...partners].sort(
    (a, b) =>
      a.createdAt.getTime() - b.createdAt.getTime() || a.id.localeCompare(b.id),
  );
  return new Map(
    byCreation.map((partner, index) => [partner.id, partnerHue(index)]),
  );
}
