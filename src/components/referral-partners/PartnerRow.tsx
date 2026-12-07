import { useAppForm } from "@/components/form/app-form";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import EditableCell from "@/components/interactive/EditableCell";
import { Button } from "@/components/interactive/Button/Button";
import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";
import type { ReferralPartner } from "@/db/schema";
import { trpc } from "@/utils/trpc";
import { useInlineEntityForm } from "@/hooks/useInlineEntityForm";
import {
  REMARKS_MAX_LENGTH,
  editPartnerFormSchema,
  toPartnerFormValues,
  toPartnerUpdatePayload,
  type EditFormFields,
} from "@/lib/validation/referralPartners";

export default function PartnerRow(partner: ReferralPartner) {
  const form = useAppForm({
    defaultValues: toPartnerFormValues(partner),
    validators: { onChange: editPartnerFormSchema },
  });

  const utils = trpc.useUtils();

  const editor = useInlineEntityForm(form, {
    update: {
      useMutation: trpc.referralPartnersRouter.update.useMutation,
      toVariables: (values: EditFormFields) =>
        toPartnerUpdatePayload(editPartnerFormSchema.parse(values)),
      successMessage: "Successfully updated!",
      errorMessage: "An error has occurred.",
      invalidate: () => utils.referralPartnersRouter.list.invalidate(),
    },
    delete: {
      useMutation: trpc.referralPartnersRouter.delete.useMutation,
      toVariables: () => ({ id: partner.id }),
      successMessage: "Successfully deleted.",
      errorMessage: "Unable to delete referral partner.",
      invalidate: () => utils.referralPartnersRouter.list.invalidate(),
    },
  });

  return (
    <TableRow>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="name">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={editor.isEditing}
                type="text"
                value={partner.name}
              />
            )}
          </form.AppField>
        </span>
      </TableCell>
      <TableCell className="whitespace-normal! wrap-anywhere min-w-48">
        <span className="text-sm font-medium text-slate-900">
          <form.AppField name="remarks">
            {(field) => (
              <EditableCell
                field={field}
                isEditing={editor.isEditing}
                type="text"
                value={partner.remarks ?? ""}
                maxLength={REMARKS_MAX_LENGTH}
                multiline
              />
            )}
          </form.AppField>
        </span>
      </TableCell>
      <TableCell>
        {editor.isEditing ? (
          <form.AppField name="isActive">
            {(field) => (
              <input
                type="checkbox"
                aria-label={`${partner.name} is active`}
                className="h-4 w-4 accent-blue-500 cursor-pointer"
                checked={field.state.value === true}
                onChange={(e) => field.handleChange(e.target.checked)}
                onBlur={field.handleBlur}
              />
            )}
          </form.AppField>
        ) : (
          <input
            type="checkbox"
            aria-label={`${partner.name} is active`}
            aria-readonly
            checked={partner.isActive}
            disabled
            readOnly
            className="h-4 w-4 accent-blue-500"
          />
        )}
      </TableCell>
      <TableCell>
        <div className="flex gap-2">
          {editor.isEditing ? (
            <>
              <Button
                colour="emerald"
                disabled={editor.isUpdatePending}
                onClick={editor.save}
                title={editor.isUpdatePending ? "Saving..." : "Save"}
              />
              <Button colour="red" onClick={editor.cancelEdit} title="Cancel" />
            </>
          ) : (
            <>
              <Button
                colour="emerald"
                onClick={editor.startEdit}
                title="Edit"
              />
              <Button
                colour="red"
                onClick={editor.requestDelete}
                title="Delete"
              />
            </>
          )}

          {editor.isDeleting && (
            <ConfirmDialog
              title="Confirm Deletion?"
              rows={[
                ["Name:", partner.name],
                ["Remarks:", partner.remarks],
                ["Active:", partner.isActive ? "Yes" : "No"],
              ]}
              isPending={editor.isDeletePending}
              confirmTitle="Delete Partner"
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
