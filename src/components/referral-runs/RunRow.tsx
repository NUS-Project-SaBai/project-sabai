import { useAppForm } from "@/components/form/app-form";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import { Button } from "@/components/interactive/Button/Button";
import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";
import type { ReferralRun } from "@/db/schema";
import { useInlineEntityForm } from "@/hooks/useInlineEntityForm";
import {
  formatRunDate,
  formatRunTime,
  toTimeInputValue,
} from "@/lib/utils/referralRun";
import {
  updateReferralRunFormInput,
  type UpdateReferralRunInput,
} from "@/server/schemas/referralRuns";
import { trpc } from "@/utils/trpc";

function toFormValues(run: ReferralRun): UpdateReferralRunInput {
  return {
    id: run.id,
    date: run.date,
    time: toTimeInputValue(run.time),
    isAcceptingNewReferrals: run.isAcceptingNewReferrals,
  };
}

export default function RunRow(run: ReferralRun) {
  const label = `${formatRunDate(run.date)} ${formatRunTime(run.time)}`;
  const form = useAppForm({
    defaultValues: toFormValues(run),
    validators: {
      onChange: updateReferralRunFormInput(run.date),
    },
  });

  const utils = trpc.useUtils();
  const editor = useInlineEntityForm(form, {
    update: {
      useMutation: trpc.referralRunsRouter.update.useMutation,
      toVariables: (values: UpdateReferralRunInput) =>
        updateReferralRunFormInput(run.date).parse(values),
      successMessage: "Successfully updated!",
      errorMessage: "An error has occurred.",
      invalidate: () => utils.referralRunsRouter.list.invalidate(),
    },
    delete: {
      useMutation: trpc.referralRunsRouter.delete.useMutation,
      toVariables: () => ({ id: run.id }),
      successMessage: "Successfully deleted.",
      errorMessage: "Unable to delete referral run.",
      invalidate: () => utils.referralRunsRouter.list.invalidate(),
    },
  });

  return (
    <TableRow>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {editor.isEditing ? (
            <form.AppField name="date">
              {(field) => (
                <field.TextField
                  label=""
                  type="date"
                  aria-label={`${label} date`}
                />
              )}
            </form.AppField>
          ) : (
            formatRunDate(run.date)
          )}
        </span>
      </TableCell>
      <TableCell>
        <span className="text-sm font-medium text-slate-900">
          {editor.isEditing ? (
            <form.AppField name="time">
              {(field) => (
                <field.TextField
                  label=""
                  type="time"
                  aria-label={`${label} time`}
                />
              )}
            </form.AppField>
          ) : (
            formatRunTime(run.time)
          )}
        </span>
      </TableCell>
      <TableCell>
        {editor.isEditing ? (
          <form.AppField name="isAcceptingNewReferrals">
            {(field) => (
              <input
                type="checkbox"
                aria-label={`${label} is active`}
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
            aria-label={`${label} is active`}
            aria-readonly
            checked={run.isAcceptingNewReferrals}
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

          {editor.isDeleting ? (
            <ConfirmDialog
              title="Confirm Deletion?"
              rows={[
                ["Date:", formatRunDate(run.date)],
                ["Time:", formatRunTime(run.time)],
                ["Active:", run.isAcceptingNewReferrals ? "Yes" : "No"],
              ]}
              isPending={editor.isDeletePending}
              confirmTitle="Delete Run"
              pendingTitle="Deleting..."
              confirmColour="red"
              onCancel={editor.closeDelete}
              onConfirm={editor.confirmDelete}
            />
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  );
}
