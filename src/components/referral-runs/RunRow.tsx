import { useState } from "react";
import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { Button } from "@/components/interactive/Button/Button";
import { ReferralRun } from "@/db/schema";
import {
  formatRunDate,
  formatRunTime,
  toTimeInputValue,
} from "@/lib/utils/referralRun";
import {
  updateReferralRunInput,
  type UpdateReferralRunInput,
} from "@/server/schemas/referralRuns";
import { trpc } from "@/utils/trpc";
import DeleteRunModal from "./DeleteRunModal";

export default function RunRow(run: ReferralRun) {
  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  const label = `${formatRunDate(run.date)} ${formatRunTime(run.time)}`;
  const savedValues: UpdateReferralRunInput = {
    id: run.id,
    date: run.date,
    time: toTimeInputValue(run.time),
    isAcceptingNewReferrals: run.isAcceptingNewReferrals,
  };

  const form = useForm<UpdateReferralRunInput>({
    resolver: zodResolver(updateReferralRunInput),
    values: savedValues,
  });

  const utils = trpc.useUtils();
  const updateMutation = trpc.referralRunsRouter.update.useMutation({
    onSuccess: () => {
      toast.success("Successfully updated!");
      utils.referralRunsRouter.list.invalidate();
      setIsEditing(false);
    },
    onError: (err) => {
      console.error(err);
      toast.error(
        err.data?.code === "CONFLICT" ? err.message : "An error has occurred.",
      );
    },
  });

  const deleteMutation = trpc.referralRunsRouter.delete.useMutation({
    onSuccess: () => {
      toast.success("Successfully deleted.");
      utils.referralRunsRouter.list.invalidate();
      setIsDeleting(false);
    },
    onError: (err) => {
      console.error(err);
      toast.error(
        err.data?.code === "CONFLICT"
          ? err.message
          : "Unable to delete referral run.",
      );
      setIsDeleting(false);
    },
  });

  function cancelEdit() {
    form.reset();
    setIsEditing(false);
  }

  // Read during render: React Hook Form only tracks the form state it sees
  // read, so reading isDirty first in the submit handler would miss changes.
  const { isDirty } = form.formState;

  const handleSubmit: SubmitHandler<UpdateReferralRunInput> = (data) => {
    if (!isDirty) {
      toast.error("No form field changed!");
      return;
    }

    updateMutation.mutate({ ...data, id: run.id });
  };

  const isSaving = updateMutation.isPending;

  return (
    <TableRow>
      <FormProvider {...form}>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {isEditing ? (
              <RHFInput
                name="date"
                label=""
                type="date"
                aria-label={`${label} date`}
              />
            ) : (
              formatRunDate(run.date)
            )}
          </span>
        </TableCell>
        <TableCell>
          <span className="text-sm font-medium text-slate-900">
            {isEditing ? (
              <RHFInput
                name="time"
                label=""
                type="time"
                aria-label={`${label} time`}
              />
            ) : (
              formatRunTime(run.time)
            )}
          </span>
        </TableCell>
        <TableCell>
          {/* Keys stop React reusing the read-only (controlled) checkbox as
              the registered (uncontrolled) one when editing starts. */}
          {isEditing ? (
            <input
              key="editing"
              type="checkbox"
              aria-label={`${label} is active`}
              className="h-4 w-4 accent-blue-500 cursor-pointer"
              {...form.register("isAcceptingNewReferrals")}
            />
          ) : (
            <input
              key="viewing"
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
            {isEditing ? (
              <>
                <Button
                  colour="emerald"
                  disabled={isSaving}
                  onClick={() => form.handleSubmit(handleSubmit)()}
                  title={isSaving ? "Saving..." : "Save"}
                />
                <Button colour="red" onClick={cancelEdit} title="Cancel" />
              </>
            ) : (
              <>
                <Button
                  colour="emerald"
                  onClick={() => setIsEditing(true)}
                  title="Edit"
                />
                <Button
                  colour="red"
                  onClick={() => setIsDeleting(true)}
                  title="Delete"
                />
              </>
            )}

            {isDeleting && (
              <DeleteRunModal
                run={run}
                isDeleting={deleteMutation.isPending}
                onCancel={() => setIsDeleting(false)}
                onConfirm={() => deleteMutation.mutate({ id: run.id })}
              />
            )}
          </div>
        </TableCell>
      </FormProvider>
    </TableRow>
  );
}
