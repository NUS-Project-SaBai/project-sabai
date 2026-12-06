import { useState } from "react";
import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import toast from "react-hot-toast";
import Modal from "@/components/interactive/Modal";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { Button } from "@/components/interactive/Button/Button";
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

/**
 * Adds a clinic day: picks a date and creates a run at each default time on it.
 */
export default function AddClinicDayModal() {
  const [modalIsOpen, setModalIsOpen] = useState<boolean>(false);

  const form = useForm<CreateReferralRunDayInput>({
    resolver: zodResolver(createReferralRunDayInput),
    defaultValues: { date: "" },
  });

  const utils = trpc.useUtils();

  const closeModal = () => {
    form.reset();
    setModalIsOpen(false);
  };

  const createDayMutation = trpc.referralRunsRouter.createDay.useMutation({
    onSuccess: () => {
      toast.success("Clinic day added!");
      utils.referralRunsRouter.list.invalidate();
      closeModal();
    },
    onError: (err) => {
      console.error(err);
      toast.error(
        err.data?.code === "CONFLICT"
          ? err.message
          : "Unable to add clinic day.",
      );
    },
  });

  const handleSubmit: SubmitHandler<CreateReferralRunDayInput> = (data) => {
    createDayMutation.mutate(data);
  };

  return (
    <>
      {modalIsOpen && (
        <Modal title="Add Clinic Day" onClose={closeModal}>
          <FormProvider {...form}>
            <form
              // The schema reports errors, not the browser's own popups
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                form.handleSubmit(handleSubmit)(e);
              }}
            >
              <p className="mb-4 text-sm text-slate-600">
                Creates a run at {DEFAULT_TIMES_TEXT} on this day. You can edit
                each run afterwards.
              </p>
              {/* min only greys out past days in the picker; the schema
                  still rejects one that is typed in */}
              <RHFInput
                name="date"
                label="Date"
                type="date"
                min={todayIso()}
                isRequired
              />
              <div className="mt-4 flex flex-row gap-2">
                <Button
                  colour="emerald"
                  type="submit"
                  className="w-full"
                  title={createDayMutation.isPending ? "Saving..." : "Save"}
                  disabled={createDayMutation.isPending}
                />
                <Button
                  colour="red"
                  title="Cancel"
                  className="w-full"
                  onClick={closeModal}
                />
              </div>
            </form>
          </FormProvider>
        </Modal>
      )}

      <Button
        colour="indigo"
        onClick={() => setModalIsOpen(true)}
        title="Add Clinic Day"
      />
    </>
  );
}
