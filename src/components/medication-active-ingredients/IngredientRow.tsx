import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
  const form = useForm<IngredientFormValues>({
    resolver: zodResolver(ingredientFormSchema),
    values: toIngredientFormValues(ingredient),
  });

  const utils = trpc.useUtils();

  const editor = useInlineEntityForm(form, {
    update: {
      useMutation: trpc.medicationActiveIngredientsRouter.update.useMutation,
      toVariables: (values: IngredientFormValues) =>
        toIngredientUpdatePayload(ingredient.id, values),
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
      <FormProvider {...form}>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {ingredient.id}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={editor.isEditing}
              name="name"
              type="text"
              value={form.getValues().name}
              label=""
            />
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={editor.isEditing}
              name="unitOfMeasurement"
              type="text"
              value={form.getValues().unitOfMeasurement}
              label=""
            />
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={editor.isEditing}
              name="fallBelow"
              type="number"
              value={form.getValues().fallBelow}
              label=""
              registerOptions={{ valueAsNumber: true }}
            />
          </span>
        </TableCell>
        <TableCell className="!whitespace-normal max-w-xs break-words">
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={editor.isEditing}
              name="remarks"
              type="text"
              value={form.getValues().remarks}
              label=""
              multiline
            />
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
              <Button
                colour="emerald"
                onClick={editor.startEdit}
                title="Edit"
              />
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
      </FormProvider>
    </TableRow>
  );
}
