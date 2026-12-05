import type { MedicationStock } from "@/db/schema/pharmacy";
import {
  isStockLocked,
  MEDICATION_STATUS_VALUES,
  stockPageStatusValues,
} from "@/lib/constants/medicationStock";
import { positiveQuantity } from "@/lib/validation/orders";
import { blankToOmitted } from "@/lib/validation/text";
import z from "zod";

export type StockStatus = (typeof MEDICATION_STATUS_VALUES)[number];

export const stockStatusDropdown = stockPageStatusValues.map((status) => ({
  label: status,
  value: status,
}));

/** Create-stock form values; the brand select and date input yield strings. */
export const createStockFormSchema = z.object({
  medicationBrandId: z.coerce
    .number()
    .int()
    .positive("Missing Brand + Active Ingredient!"),
  quantity: z.coerce.number().pipe(positiveQuantity),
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
  quantity: z.coerce.number().pipe(positiveQuantity),
  location: z.string().min(1),
  stockStatus: z.enum(stockPageStatusValues),
  remarks: z.preprocess(blankToOmitted, z.string().optional()),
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
