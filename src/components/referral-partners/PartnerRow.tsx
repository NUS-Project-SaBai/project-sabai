import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
  const form = useForm<EditFormFields>({
    resolver: zodResolver(editPartnerFormSchema),
    values: toPartnerFormValues(partner),
  });

  const utils = trpc.useUtils();

  const editor = useInlineEntityForm(form, {
    update: {
      useMutation: trpc.referralPartnersRouter.update.useMutation,
      toVariables: (values: EditFormFields) => toPartnerUpdatePayload(values),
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
      <FormProvider {...form}>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={editor.isEditing}
              name="name"
              type="text"
              value={partner.name}
            />
          </span>
        </TableCell>
        <TableCell className="whitespace-normal! wrap-anywhere min-w-48">
          <span className="text-sm font-medium text-slate-900">
            <EditableCell
              isEditing={editor.isEditing}
              name="remarks"
              type="text"
              value={partner.remarks ?? ""}
              maxLength={REMARKS_MAX_LENGTH}
              multiline
            />
          </span>
        </TableCell>
        <TableCell>
          {editor.isEditing ? (
            <input
              type="checkbox"
              aria-label={`${partner.name} is active`}
              className="h-4 w-4 accent-blue-500 cursor-pointer"
              {...form.register("isActive")}
            />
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
                <Button
                  colour="red"
                  onClick={editor.cancelEdit}
                  title="Cancel"
                />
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
      </FormProvider>
    </TableRow>
  );
}
