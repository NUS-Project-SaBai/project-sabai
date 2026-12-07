import { Pencil, Trash2 } from "lucide-react";
import { useAppForm } from "@/components/form/app-form";
import { ConfirmDialog } from "@/components/interactive/ConfirmDialog";
import { TableCell, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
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
    <TableRow className="border-border/70 hover:bg-accent/50">
      <TableCell className="px-3 py-1.5 text-sm font-medium">
        {editor.isEditing ? (
          <form.AppField name="date">
            {(field) => (
              <field.TextField
                label=""
                type="date"
                aria-label={`${label} date`}
                labelClassName="sr-only"
              />
            )}
          </form.AppField>
        ) : (
          formatRunDate(run.date)
        )}
      </TableCell>
      <TableCell className="px-3 py-1.5 text-sm font-medium">
        {editor.isEditing ? (
          <form.AppField name="time">
            {(field) => (
              <field.TextField
                label=""
                type="time"
                aria-label={`${label} time`}
                labelClassName="sr-only"
              />
            )}
          </form.AppField>
        ) : (
          formatRunTime(run.time)
        )}
      </TableCell>
      <TableCell className="px-3 py-1.5">
        {editor.isEditing ? (
          <form.AppField name="isAcceptingNewReferrals">
            {(field) => (
              <input
                type="checkbox"
                aria-label={`${label} is active`}
                className="size-4 cursor-pointer accent-primary touch:size-5"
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
            className="size-4 accent-primary"
          />
        )}
      </TableCell>
      <TableCell className="px-3 py-1.5">
        <div className="flex gap-2">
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
