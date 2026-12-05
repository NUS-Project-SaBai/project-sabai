import type { RouterOutput } from "@/utils/trpc";

export type PatientsRouterListWithLatestVisitOutput =
  RouterOutput["patientsRouter"]["listWithLatestVisit"];
export type PatientsRouterListWithLatestVisitItem =
  PatientsRouterListWithLatestVisitOutput[number];

export type MedicationStockRouterListWithBrandAndActiveIngredientItem =
  RouterOutput["medicationStockRouter"]["listWithBrandAndActiveIngredient"][number];

export type MedicationActiveIngredientsRouterListItem =
  RouterOutput["medicationActiveIngredientsRouter"]["list"][number];

export type MedicationBrandRouterListWithActiveIngredientNameItem =
  RouterOutput["medicationBrandRouter"]["listWithActiveIngredientName"][number];

export type ReferralPartnersRouterListItem =
  RouterOutput["referralPartnersRouter"]["list"][number];

export type VillageCodesRouterListItem =
  RouterOutput["villageCodesRouter"]["list"][number];

export type OrdersRouterListPendingItem =
  RouterOutput["ordersRouter"]["listPending"][number];

export type ReferralRouterListItem =
  RouterOutput["referralRouter"]["list"][number];

export type BroadcastsRouterListItem =
  RouterOutput["broadcastsRouter"]["list"][number];
