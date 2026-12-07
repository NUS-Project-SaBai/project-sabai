import { Pencil, Trash2 } from "lucide-react";
import { cn } from "cn";
import { useAppForm } from "@/components/form/app-form";
import { TableCell, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import EditableCell from "@/components/interactive/EditableCell";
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

const cellClass = "px-3 py-1.5 text-sm align-middle";

/** Active in green, inactive (no longer offered at the booth) muted. */
export function PartnerStatus({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center border px-1.5 text-xs font-semibold",
        isActive
          ? "border-success/40 bg-success-subtle text-success"
          : "border-border bg-muted text-muted-foreground",
      )}
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

/** One partner's inline edit form, save/delete state and controls. */
function usePartnerEditor(partner: ReferralPartner) {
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

  const activeCheckbox = editor.isEditing ? (
    <form.AppField name="isActive">
      {(field) => (
        <input
          type="checkbox"
          aria-label={`${partner.name} is active`}
          className="size-4 cursor-pointer accent-primary touch:size-5"
          checked={field.state.value === true}
          onChange={(e) => field.handleChange(e.target.checked)}
          onBlur={field.handleBlur}
        />
      )}
    </form.AppField>
  ) : null;

  const actions = (
    <>
      {editor.isEditing ? (
        <>
          <Button disabled={editor.isUpdatePending} onClick={editor.save}>
            {editor.isUpdatePending ? "Saving..." : "Save"}
          </Button>
          <Button
            variant="outline"
            disabled={!editor.canCancel}
            onClick={editor.cancelEdit}
          >
            Cancel
          </Button>
        </>
      ) : (
        <>
          <Button variant="outline" onClick={editor.startEdit}>
            <Pencil aria-hidden />
            Edit
          </Button>
          <Button variant="destructive" onClick={editor.requestDelete}>
            <Trash2 aria-hidden />
            Delete
          </Button>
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
    </>
  );

  return { form, editor, activeCheckbox, actions };
}

/** A partner as a table row, edited in place. */
export default function PartnerRow(partner: ReferralPartner) {
  const { form, editor, activeCheckbox, actions } = usePartnerEditor(partner);

  return (
    <TableRow className="border-border/70 hover:bg-accent/50">
      <TableCell className={cn(cellClass, "font-semibold")}>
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
      </TableCell>
      <TableCell
        className={cn(cellClass, "min-w-48 whitespace-normal wrap-anywhere")}
      >
        {editor.isEditing ? (
          <form.AppField name="remarks">
            {(field) => (
              <EditableCell
                field={field}
                isEditing
                type="text"
                value={partner.remarks ?? ""}
                maxLength={REMARKS_MAX_LENGTH}
                multiline
              />
            )}
          </form.AppField>
        ) : partner.remarks ? (
          <span className="text-muted-foreground">{partner.remarks}</span>
        ) : (
          <span className="text-muted-foreground">–</span>
        )}
      </TableCell>
      <TableCell className={cellClass}>
        {activeCheckbox ?? <PartnerStatus isActive={partner.isActive} />}
      </TableCell>
      <TableCell className={cellClass}>
        <div className="flex justify-end gap-1.5">{actions}</div>
      </TableCell>
    </TableRow>
  );
}

/** The same partner as a phone card, with the same inline editing. */
export function PartnerCard(partner: ReferralPartner) {
  const { form, editor, activeCheckbox, actions } = usePartnerEditor(partner);

  if (editor.isEditing) {
    return (
      <li className="flex flex-col gap-3 bg-accent/40 px-3 py-3">
        <form.AppField name="name">
          {(field) => <field.TextField label="Name" />}
        </form.AppField>
        <form.AppField name="remarks">
          {(field) => (
            <field.TextareaField
              label="Remarks"
              rows={2}
              maxLength={REMARKS_MAX_LENGTH}
            />
          )}
        </form.AppField>
        <label className="flex min-h-11 items-center gap-2.5">
          {activeCheckbox}
          Active
        </label>
        <div className="flex gap-2 *:flex-1">{actions}</div>
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-1.5 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 font-semibold break-words">{partner.name}</p>
        <PartnerStatus isActive={partner.isActive} />
      </div>
      {partner.remarks ? (
        <p className="text-sm break-words text-muted-foreground">
          {partner.remarks}
        </p>
      ) : null}
      <div className="flex gap-2 *:flex-1">{actions}</div>
    </li>
  );
}
