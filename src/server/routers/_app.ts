/**
 * This file contains the root router of the tRPC-backend
 */
import { createCallerFactory, publicProcedure, router } from "@/server/trpc";
import { villageCodesRouter } from "./village_codes_router";
import { patientsRouter } from "./patients_router";
import { medicationActiveIngredientsRouter } from "./medication_active_ingredient_router";
import { medicationBrandRouter } from "./medication_brand_router";
import { medicationStockRouter } from "./medication_stock_router";
import { visitsRouter } from "./visits_router";
import { vitalsRouter } from "./vitals_router";
import { childVitalsRouter } from "./child_vitals_router";
import { eyesightRouter } from "./eyesight_router";
import { pubertyRouter } from "./puberty_router";
import { consultsRouter } from "./consults_router";
import { referralRouter } from "./referral_router";
import { referralPartnersRouter } from "./referral_partners_router";
import { referralRunsRouter } from "./referral_runs_router";
import { ordersRouter } from "./orders_router";
import { filesRouter } from "./files_router";
import { broadcastsRouter } from "./broadcasts_router";
import { dentalRouter } from "./dental_router";
import { usersRouter } from "./users_router";

export const appRouter = router({
  healthcheck: publicProcedure.query(() => "yay!"),

  villageCodesRouter: villageCodesRouter,
  patientsRouter: patientsRouter,
  medicationActiveIngredientsRouter: medicationActiveIngredientsRouter,
  medicationBrandRouter: medicationBrandRouter,
  medicationStockRouter: medicationStockRouter,
  visitsRouter: visitsRouter,
  vitalsRouter: vitalsRouter,
  childVitalsRouter: childVitalsRouter,
  eyesightRouter: eyesightRouter,
  pubertyRouter: pubertyRouter,
  consultsRouter: consultsRouter,
  referralRouter: referralRouter,
  referralPartnersRouter: referralPartnersRouter,
  referralRunsRouter: referralRunsRouter,
  ordersRouter: ordersRouter,
  filesRouter: filesRouter,
  broadcastsRouter: broadcastsRouter,
  dentalRouter: dentalRouter,
  usersRouter: usersRouter,
});

export const createCaller = createCallerFactory(appRouter);

export type AppRouter = typeof appRouter;
