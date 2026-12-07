import { useState } from "react";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { Button } from "@/components/interactive/Button/Button";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import {
  PARTNER_DEFAULT_VALUES,
  REMARKS_MAX_LENGTH,
  partnerFormSchema,
  toPartnerPayload,
  type AddFormFields,
} from "@/lib/validation/referralPartners";

export default function AddPartnerModal() {
  const [modalIsOpen, setModalIsOpen] = useState<boolean>(false);

  const form = useAppForm({
    defaultValues: PARTNER_DEFAULT_VALUES,
    validators: { onChange: partnerFormSchema },
    onSubmit: ({ value }) => {
      createMutation.mutate(toPartnerPayload(partnerFormSchema.parse(value)));
    },
  });

  const utils = trpc.useUtils();

  const closeModal = () => {
    form.reset();
    setModalIsOpen(false);
  };

  const createMutation = useFormMutation<AddFormFields>(
    trpc.referralPartnersRouter.create.useMutation,
    {
      successMessage: "Successfully created!",
      errorMessage: "An error has occurred.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.referralPartnersRouter.list.invalidate(),
      onSuccess: closeModal,
    },
  );

  return (
    <>
      {modalIsOpen && (
        <Modal title="Add New Referral Partner" onClose={closeModal}>
          <ModalToast />
          <form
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
              {(field) => <field.CheckboxField label="Is Active?" />}
            </form.AppField>
            <div className="flex flex-row gap-2">
              <Button
                colour="emerald"
                type="submit"
                className="w-full"
                title={createMutation.isPending ? "Saving..." : "Save"}
                disabled={createMutation.isPending}
              />
              <Button
                colour="white"
                title="Cancel"
                className="w-full"
                onClick={closeModal}
              />
            </div>
          </form>
        </Modal>
      )}

      <Button
        colour="indigo"
        onClick={() => setModalIsOpen(true)}
        title="Add Referral Partner"
      />
    </>
  );
}
