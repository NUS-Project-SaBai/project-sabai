// Re-exported so existing scan-face importers keep working while the shared
// definitions live in `@/lib/constants`.
export {
  PEDIATRIC_AGE_THRESHOLD,
  SCOLIOSIS_OPTIONS,
} from "@/lib/constants/patients";
export {
  ALL_PUBERTY_ITEMS,
  PUBERTY_ITEMS_BY_GENDER,
} from "@/lib/constants/puberty";
export type {
  PubertyAgeField,
  PubertyFlag,
  PubertyItem,
  PubertyPayload,
} from "@/lib/constants/puberty";
