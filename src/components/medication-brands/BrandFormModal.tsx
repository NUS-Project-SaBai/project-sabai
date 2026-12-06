import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import {
  BRAND_DEFAULT_VALUES,
  brandFormSchema,
  toBrandFormValues,
  toBrandPayload,
  toBrandUpdatePayload,
  type AddFormFields,
  type EditFormFields,
} from "@/lib/validation/medicationBrands";
import type { MedicationBrandRouterListWithActiveIngredientNameItem } from "@/utils/trpc-types";
import IngredientDropdown from "./IngredientDropdown";

type Brand = MedicationBrandRouterListWithActiveIngredientNameItem;

/** Adds a brand, or edits `brand` when one is given. */
export default function BrandFormModal({
  brand,
  onClose,
}: {
  brand?: Brand;
  onClose: () => void;
}) {
  const utils = trpc.useUtils();
  const invalidate = () =>
    utils.medicationBrandRouter.listWithActiveIngredientName.invalidate();

  const {
    data: ingredients,
    isLoading,
    isError,
  } = trpc.medicationActiveIngredientsRouter.list.useQuery();

  // What the dialog opened with. `brand` is the live row and may refresh
  // while open; "changed" is always measured against these.
  const [initialValues] = useState(
    () =>
      (brand
        ? toBrandFormValues(brand)
        : {
            ...BRAND_DEFAULT_VALUES,
            // The ingredient must be picked explicitly, so it starts unanswered.
            activeIngredientId: undefined as unknown as number,
          }) as AddFormFields,
  );

  const form = useAppForm({
    defaultValues: initialValues,
    validators: { onChange: brandFormSchema },
    onSubmit: ({ value }) => {
      const values = brandFormSchema.parse(value);
      if (brand) {
        updateMutation.mutate(
          toBrandUpdatePayload({ ...values, id: brand.id }),
        );
      } else {
        createMutation.mutate(toBrandPayload(values));
      }
    },
  });

  // Typing a change and then undoing it counts as unchanged.
  const isChanged = useSelector(
    form.store,
    (state) =>
      state.values.name !== initialValues.name ||
      state.values.activeIngredientId !== initialValues.activeIngredientId ||
      (state.values.remarks ?? "") !== (initialValues.remarks ?? ""),
  );
  const selectedIngredientId = useSelector(
    form.store,
    (state) => state.values.activeIngredientId,
  );
  const unit =
    ingredients?.find((ingredient) => ingredient.id === selectedIngredientId)
      ?.unitOfMeasurement ?? brand?.unitOfMeasurement;

  const createMutation = useFormMutation<AddFormFields>(
    trpc.medicationBrandRouter.create.useMutation,
    {
      successMessage: "Successfully created!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate,
      onSuccess: onClose,
    },
  );

  const updateMutation = useFormMutation<EditFormFields>(
    trpc.medicationBrandRouter.update.useMutation,
    {
      successMessage: "Successfully updated!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate,
      onSuccess: onClose,
    },
  );

  const isPending = brand ? updateMutation.isPending : createMutation.isPending;

  return (
    <Modal title={brand ? "Edit Brand" : "Add New Brand"} onClose={onClose}>
      <ModalToast />
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (brand && !isChanged) {
            toast.error("No form field changed!", { toasterId: "modal" });
            return;
          }
          void form.handleSubmit();
        }}
      >
        <form.AppField name="name">
          {(field) => <field.TextField label="Name" isRequired />}
        </form.AppField>

        <form.AppField name="activeIngredientId">
          {() => (
            <IngredientDropdown
              ingredients={ingredients}
              isLoading={isLoading}
              isError={isError}
              label="Active Ingredient"
              isRequired
            />
          )}
        </form.AppField>

        <p className="-mt-2 text-xs text-muted-foreground touch:text-sm">
          Counted in{" "}
          <span className="font-semibold text-foreground">{unit ?? "–"}</span>
        </p>

        <form.AppField name="remarks">
          {(field) => <field.TextareaField label="Remarks" rows={2} />}
        </form.AppField>

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={isPending || isLoading || isError || !ingredients?.length}
          >
            {isPending ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
