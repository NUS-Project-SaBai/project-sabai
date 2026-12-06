import { useAppForm } from "@/components/form/app-form";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import EditableCell from "@/components/interactive/EditableCell";
import { Button } from "@/components/interactive/Button/Button";
import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";
import type { MedicationActiveIngredient } from "@/db/schema";
import { trpc } from "@/utils/trpc";
import { useInlineEntityForm } from "@/hooks/useInlineEntityForm";
import {
  ingredientFormSchema,
  toIngredientFormValues,
  toIngredientUpdatePayload,
  type IngredientFormValues,
} from "@/lib/validation/medicationActiveIngredients";

export default function IngredientRow(ingredient: MedicationActiveIngredient) {
  const form = useAppForm({
    defaultValues: toIngredientFormValues(ingredient),
    validators: { onChange: ingredientFormSchema },
  });

  const utils = trpc.useUtils();

  const editor = useInlineEntityForm(form, {
    update: {
      useMutation: trpc.medicationActiveIngredientsRouter.update.useMutation,
      toVariables: (values: IngredientFormValues) =>
        toIngredientUpdatePayload(
          ingredient.id,
          ingredientFormSchema.parse(values),
        ),
      successMessage: "Successfully updated!",
      errorMessage: "An error has occurred.",
      invalidate: () =>
        utils.medicationActiveIngredientsRouter.list.invalidate(),
    },
    delete: {
      useMutation: trpc.medicationActiveIngredientsRouter.delete.useMutation,
      toVariables: () => ({ id: ingredient.id }),
      successMessage: "Successfully deleted.",
      errorMessage:
        "Error! Check that there are no brands that depend on this active ingredient.",
      invalidate: () =>
        utils.medicationActiveIngredientsRouter.list.invalidate(),
    },
  });

  return (
    <TableRow>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {ingredient.id}
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="name">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={editor.isEditing}
                type="text"
                value={ingredient.name}
                label=""
              />
            )}
          </form.AppField>
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="unitOfMeasurement">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={editor.isEditing}
                type="text"
                value={ingredient.unitOfMeasurement}
                label=""
              />
            )}
          </form.AppField>
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="fallBelow">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={editor.isEditing}
                type="number"
                value={ingredient.fallBelow}
                label=""
              />
            )}
          </form.AppField>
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
                value={ingredient.remarks}
                label=""
                multiline
              />
            )}
          </form.AppField>
        </span>
      </TableCell>
      <TableCell>
        <div className="flex gap-2">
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
                ["Active Ingredient:", ingredient.name],
                ["Unit:", ingredient.unitOfMeasurement],
                ["Fall Below:", ingredient.fallBelow],
                ["Remarks:", ingredient.remarks],
              ]}
              isPending={editor.isDeletePending}
              confirmTitle="Delete Ingredient"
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
