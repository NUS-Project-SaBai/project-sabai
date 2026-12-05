import { useSelector } from "@tanstack/react-form";
import { useAppForm } from "@/components/form/app-form";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import EditableCell from "@/components/interactive/EditableCell";
import { Button } from "@/components/interactive/Button/Button";
import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";
import type { MedicationBrand } from "@/db/schema";
import { trpc } from "@/utils/trpc";
import { useInlineEntityForm } from "@/hooks/useInlineEntityForm";
import {
  editBrandFormSchema,
  toBrandFormValues,
  toBrandUpdatePayload,
  type EditFormFields,
} from "@/lib/validation/medicationBrands";
import IngredientDropdown from "./IngredientDropdown";

type BrandRowProps = MedicationBrand & {
  activeIngredientName: string;
  unitOfMeasurement: string;
};

export default function BrandRow(brand: BrandRowProps) {
  const form = useAppForm({
    defaultValues: toBrandFormValues(brand),
    validators: { onChange: editBrandFormSchema },
  });

  const utils = trpc.useUtils();

  const editor = useInlineEntityForm(form, {
    update: {
      useMutation: trpc.medicationBrandRouter.update.useMutation,
      toVariables: (values: EditFormFields) =>
        toBrandUpdatePayload(editBrandFormSchema.parse(values)),
      successMessage: "Successfully updated!",
      errorMessage: "An error has occurred.",
      invalidate: () =>
        utils.medicationBrandRouter.listWithActiveIngredientName.invalidate(),
    },
    delete: {
      useMutation: trpc.medicationBrandRouter.delete.useMutation,
      toVariables: () => ({ id: brand.id }),
      successMessage: "Successfully deleted.",
      errorMessage:
        "Error! Check that there are no stock records that depend on this brand.",
      invalidate: () =>
        utils.medicationBrandRouter.listWithActiveIngredientName.invalidate(),
    },
  });

  const {
    data: ingredients,
    isLoading,
    isError,
  } = trpc.medicationActiveIngredientsRouter.list.useQuery(undefined, {
    enabled: editor.isEditing,
  });

  const selectedIngredientId = useSelector(
    form.store,
    (state) => state.values.activeIngredientId,
  );
  const selectedIngredient = ingredients?.find(
    (ingredient) => ingredient.id === selectedIngredientId,
  );

  return (
    <TableRow>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">{brand.id}</span>
      </TableCell>

      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="name">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={editor.isEditing}
                type="text"
                value={brand.name}
                label=""
              />
            )}
          </form.AppField>
        </span>
      </TableCell>

      <TableCell>
        {editor.isEditing ? (
          <div className="text-sm font-medium text-slate-900">
            <form.AppField name="activeIngredientId">
              {() => (
                <IngredientDropdown
                  ingredients={ingredients}
                  isLoading={isLoading}
                  isError={isError}
                />
              )}
            </form.AppField>
          </div>
        ) : (
          <span className="text-sm font-medium text-slate-900">
            {brand.activeIngredientName}
          </span>
        )}
      </TableCell>

      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {editor.isEditing
            ? (selectedIngredient?.unitOfMeasurement ?? brand.unitOfMeasurement)
            : brand.unitOfMeasurement}
        </span>
      </TableCell>

      <TableCell className="!whitespace-normal max-w-xs break-words">
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="remarks">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={editor.isEditing}
                type="text"
                value={brand.remarks}
                label=""
                multiline
              />
            )}
          </form.AppField>
        </span>
      </TableCell>

      <TableCell>
        <div className="flex items-left gap-2">
          {editor.isEditing ? (
            <Button
              colour="emerald"
              disabled={editor.isUpdatePending}
              onClick={editor.save}
              title={editor.isUpdatePending ? "Saving..." : "Save"}
            />
          ) : (
            <Button colour="emerald" onClick={editor.startEdit} title="Edit" />
          )}

          {editor.isEditing ? (
            <Button onClick={editor.cancelEdit} colour="red" title="Cancel" />
          ) : (
            <Button
              onClick={editor.requestDelete}
              colour="red"
              title="Delete"
            />
          )}

          {editor.isDeleting && (
            <ConfirmDialog
              title="Confirm Deletion?"
              rows={[
                ["Brand:", brand.name],
                ["Active Ingredient:", brand.activeIngredientName],
                ["Unit:", brand.unitOfMeasurement],
                ["Remarks:", brand.remarks],
              ]}
              isPending={editor.isDeletePending}
              confirmTitle="Delete Brand"
              pendingTitle="Deleting..."
              confirmColour="red"
              onCancel={editor.closeDelete}
              onConfirm={editor.confirmDelete}
            />
          )}
        </div>
      </TableCell>
    </TableRow>
  );
}
