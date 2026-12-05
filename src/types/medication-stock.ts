import type { MedicationStock } from "@/db/schema/pharmacy";
import {
  isStockLocked,
  MEDICATION_STATUS_VALUES,
  stockPageStatusValues,
} from "@/lib/constants/medicationStock";
import z from "zod";
import { zfd } from "zod-form-data";

export type StockStatus = (typeof MEDICATION_STATUS_VALUES)[number];

export const stockStatusDropdown = stockPageStatusValues.map((status) => ({
  label: status,
  value: status,
}));

/**
 * Values as they arrive from the create-stock form controls: the brand select
 * and date input hand back strings, so the numeric/date fields are coerced
 * before the mutation is called.
 */
export const createStockFormSchema = z.object({
  medicationBrandId: z.coerce
    .number()
    .int()
    .positive("Missing Brand + Active Ingredient!"),
  quantity: z.coerce
    .number()
    .int()
    .min(1, "Please input only positive values."),
  expiry: z.coerce.date(),
  location: z.string().min(1, "Missing Location!"),
  stockStatus: z.enum(stockPageStatusValues),
  remarks: z.string().optional(),
});

export type CreateStockFormInput = z.input<typeof createStockFormSchema>;
export type CreateFormFields = z.output<typeof createStockFormSchema>;

export type MedicationStockWithBrandAndActiveIngredient = MedicationStock & {
  medicationBrandName: string;
  medicationActiveIngredientName: string;
  isLowStock: boolean;
};

export const splitSchema = z.object({
  quantity: zfd.numeric(z.number().int().positive()),
  location: zfd.text(z.string()),
  stockStatus: zfd.text(z.enum(stockPageStatusValues)),
  remarks: zfd.text(z.string().optional()),
});

export type SplitPayload = z.infer<typeof splitSchema>;

export type SplitChild = Omit<
  MedicationStockWithBrandAndActiveIngredient,
  "stockStatus"
> & {
  stockStatus: SplitPayload["stockStatus"];
};

export const StockStatusSchema = z
  .enum(MEDICATION_STATUS_VALUES)
  .refine((status) => !isStockLocked(status), {
    message: "Stock status cannot be reserved or dispensed.",
  });
