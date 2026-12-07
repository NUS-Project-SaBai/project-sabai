import { useState } from "react";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/interactive/Button/Button";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import { DEFAULT_REFERRAL_RUN_TIMES } from "@/lib/constants/referralRunTimes";
import { todayIso } from "@/lib/utils/date";
import { formatRunTime } from "@/lib/utils/referralRun";
import {
  createReferralRunDayInput,
  type CreateReferralRunDayInput,
} from "@/server/schemas/referralRuns";
import { trpc } from "@/utils/trpc";

const DEFAULT_TIMES_TEXT =
  DEFAULT_REFERRAL_RUN_TIMES.map(formatRunTime).join(" and ");

const DEFAULT_VALUES: CreateReferralRunDayInput = { date: "" };

/**
 * Adds a clinic day: picks a date and creates a run at each default time on it.
 */
export default function AddClinicDayModal() {
  const [modalIsOpen, setModalIsOpen] = useState(false);

  const form = useAppForm({
    defaultValues: DEFAULT_VALUES,
    validators: {
      onChange: createReferralRunDayInput,
      onSubmit: createReferralRunDayInput,
    },
    onSubmit: ({ value }) => {
      createMutation.mutate(createReferralRunDayInput.parse(value));
    },
  });

  const utils = trpc.useUtils();

  const closeModal = () => {
    form.reset();
    setModalIsOpen(false);
  };

  const createMutation = useFormMutation<CreateReferralRunDayInput>(
    trpc.referralRunsRouter.createDay.useMutation,
    {
      successMessage: "Clinic day added!",
      errorMessage: "Unable to add clinic day.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.referralRunsRouter.list.invalidate(),
      onSuccess: closeModal,
    },
  );

  return (
    <>
      {modalIsOpen ? (
        <Modal title="Add Clinic Day" onClose={closeModal}>
          <ModalToast />
          <form
            // The schema reports errors, not the browser's own popups
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            <p className="mb-4 text-sm text-slate-600">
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
            <div className="mt-4 flex flex-row gap-2">
              <Button
                colour="emerald"
                type="submit"
                className="w-full"
                title={createMutation.isPending ? "Saving..." : "Save"}
                disabled={createMutation.isPending}
              />
              <Button
                colour="red"
                title="Cancel"
                className="w-full"
                onClick={closeModal}
              />
            </div>
          </form>
        </Modal>
      ) : null}

      <Button
        colour="indigo"
        onClick={() => setModalIsOpen(true)}
        title="Add Clinic Day"
      />
    </>
  );
}
