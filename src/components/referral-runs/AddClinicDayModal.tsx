import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/ui/button";
import { useFormMutation } from "@/hooks/useFormMutation";
import { trpc } from "@/utils/trpc";
import { useMachine } from "@/lib/machines/machine";
import {
  canCloseDialog,
  canSubmitDialog,
  saveDialogMachine,
} from "@/lib/machines/saveDialog";
import { DEFAULT_REFERRAL_RUN_TIMES } from "@/lib/constants/referralRunTimes";
import { todayIso } from "@/lib/utils/date";
import { formatRunTime } from "@/lib/utils/referralRun";
import {
  createReferralRunDayInput,
  type CreateReferralRunDayInput,
} from "@/server/schemas/referralRuns";

const DEFAULT_TIMES_TEXT =
  DEFAULT_REFERRAL_RUN_TIMES.map(formatRunTime).join(" and ");

const DEFAULT_VALUES: CreateReferralRunDayInput = { date: "" };

/**
 * Adds a clinic day: picks a date and creates a run at each default time on it.
 */
export default function AddClinicDayModal() {
  const [dialog, send] = useMachine(saveDialogMachine);
  const canClose = canCloseDialog(dialog);

  const form = useAppForm({
    defaultValues: DEFAULT_VALUES,
    validators: {
      onChange: createReferralRunDayInput,
      onSubmit: createReferralRunDayInput,
    },
    onSubmit: ({ value }) => {
      if (!canSubmitDialog(dialog)) return;
      send({ type: "submit" });
      createMutation.mutate(createReferralRunDayInput.parse(value));
    },
  });

  const utils = trpc.useUtils();

  const closeModal = () => {
    if (!canClose) return;
    form.reset();
    send({ type: "close" });
  };

  const createMutation = useFormMutation<CreateReferralRunDayInput>(
    trpc.referralRunsRouter.createDay.useMutation,
    {
      successMessage: "Clinic day added!",
      errorMessage: "Unable to add clinic day.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.referralRunsRouter.list.invalidate(),
      onSuccess: () => {
        form.reset();
        send({ type: "succeeded" });
      },
      onError: () => send({ type: "failed" }),
    },
  );

  return (
    <>
      {dialog.kind !== "closed" ? (
        <Modal
          title="Add Clinic Day"
          onClose={closeModal}
          canClose={canClose}
        >
          <ModalToast />
          <form
            className="flex flex-col gap-3"
            // The schema reports errors, not the browser's own popups
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            <p className="text-sm text-muted-foreground">
              Creates a run at {DEFAULT_TIMES_TEXT} on this day. You can edit
              each run afterwards.
            </p>
            {/* min only greys out past days in the picker; the schema
                still rejects one that is typed in */}
            <form.AppField name="date">
              {(field) => (
                <field.TextField
                  label="Date"
                  type="date"
                  min={todayIso()}
                  isRequired
                />
              )}
            </form.AppField>
            <div className="flex flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:justify-end">
              <Button
                type="button"
                variant="outline"
                disabled={!canClose}
                onClick={closeModal}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!canSubmitDialog(dialog)}>
                {dialog.kind === "saving" ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </Modal>
      ) : null}

      <Button type="button" onClick={() => send({ type: "open" })}>
        Add Clinic Day
      </Button>
    </>
  );
}
