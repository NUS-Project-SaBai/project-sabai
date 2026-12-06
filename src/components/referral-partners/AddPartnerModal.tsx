import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import { useMachine } from "@/lib/machines/machine";
import {
  canCloseDialog,
  canSubmitDialog,
  saveDialogMachine,
} from "@/lib/machines/saveDialog";
import {
  PARTNER_DEFAULT_VALUES,
  REMARKS_MAX_LENGTH,
  partnerFormSchema,
  toPartnerPayload,
  type AddFormFields,
} from "@/lib/validation/referralPartners";

/** "Add Referral Partner" and its dialog. States: `saveDialog` machine. */
export default function AddPartnerModal() {
  const [dialog, send] = useMachine(saveDialogMachine);
  const canClose = canCloseDialog(dialog);

  const form = useAppForm({
    defaultValues: PARTNER_DEFAULT_VALUES,
    validators: { onChange: partnerFormSchema },
    onSubmit: ({ value }) => {
      if (!canSubmitDialog(dialog)) return;
      send({ type: "submit" });
      createMutation.mutate(toPartnerPayload(partnerFormSchema.parse(value)));
    },
  });

  const utils = trpc.useUtils();

  const closeModal = () => {
    if (!canClose) return;
    form.reset();
    send({ type: "close" });
  };

  const createMutation = useFormMutation<AddFormFields>(
    trpc.referralPartnersRouter.create.useMutation,
    {
      successMessage: "Successfully created!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.referralPartnersRouter.list.invalidate(),
      onSuccess: () => {
        form.reset();
        send({ type: "succeeded" });
      },
      onError: () => send({ type: "failed" }),
    },
  );

  return (
    <>
      {dialog.kind !== "closed" && (
        <Modal
          title="Add New Referral Partner"
          onClose={closeModal}
          canClose={canClose}
        >
          <ModalToast />
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void form.handleSubmit();
            }}
          >
            <form.AppField name="name">
              {(field) => <field.TextField label="Name" isRequired />}
            </form.AppField>
            <form.AppField name="remarks">
              {(field) => (
                <field.TextField
                  label="Remarks"
                  maxLength={REMARKS_MAX_LENGTH}
                />
              )}
            </form.AppField>
            <form.AppField name="isActive">
              {(field) => <field.CheckboxField label="Active" />}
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
      )}

      <Button onClick={() => send({ type: "open" })}>
        <Plus aria-hidden />
        Add Referral Partner
      </Button>
    </>
  );
}
