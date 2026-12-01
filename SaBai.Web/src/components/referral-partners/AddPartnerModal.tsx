import { useState } from "react";
import { FormProvider, useForm, SubmitHandler } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import Modal from "@/components/interactive/Modal";
import ModalToast from "@/components/interactive/ModalToast";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { Button } from "@/components/interactive/Button/Button";
import {
  saBaiAPIEndpointsReferralPartnersCreatePostEndpointMutationOptions,
  saBaiAPIEndpointsReferralPartnersListGetEndpointQueryKey,
} from "@sabai/sdk/hooks";
import { apiConfig } from "@/lib/api/config";
import { getApiErrorMessage } from "@/lib/api/errors";
import {
  partnerFormSchema,
  REMARKS_MAX_LENGTH,
} from "@/lib/validation/referralPartners";
import type { AddFormFields } from "./types";

const DEFAULT_VALUES: AddFormFields = {
  name: "",
  remarks: "",
  isActive: true,
};

export default function AddPartnerModal() {
  const [modalIsOpen, setModalIsOpen] = useState<boolean>(false);

  const form = useForm<AddFormFields>({
    resolver: zodResolver(partnerFormSchema),
    defaultValues: DEFAULT_VALUES,
  });

  const queryClient = useQueryClient();

  const closeModal = () => {
    form.reset();
    setModalIsOpen(false);
  };

  const createMutation = useMutation({
    ...saBaiAPIEndpointsReferralPartnersCreatePostEndpointMutationOptions(
      apiConfig,
    ),
    onSuccess: () => {
      toast.success("Successfully created!");
      queryClient.invalidateQueries({
        queryKey: saBaiAPIEndpointsReferralPartnersListGetEndpointQueryKey(),
      });
      closeModal();
    },
    onError: (err) => {
      console.error(err);
      toast.error(getApiErrorMessage(err, "An error has occurred."), {
        toasterId: "modal",
      });
    },
  });

  const handleSubmit: SubmitHandler<AddFormFields> = async (data) => {
    createMutation.mutate({
      body: {
        name: data.name,
        // blank remarks are stored as null
        remarks: data.remarks || null,
        isActive: data.isActive,
      },
    });
  };

  return (
    <>
      {modalIsOpen && (
        <Modal title="Add New Referral Partner" onClose={closeModal}>
          <ModalToast />
          <FormProvider {...form}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                form.handleSubmit(handleSubmit)(e);
              }}
            >
              <RHFInput name="name" label="Name" type="text" isRequired />
              <RHFInput
                name="remarks"
                label="Remarks"
                type="text"
                maxLength={REMARKS_MAX_LENGTH}
              />
              <RHFInput name="isActive" label="Is Active?" type="checkbox" />
              <div className="flex flex-row gap-2">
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
          </FormProvider>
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
