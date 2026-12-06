import { trpc } from "@/utils/trpc";
import toast from "react-hot-toast";
import { zodResolver } from "@hookform/resolvers/zod";
import Modal from "@/components/interactive/Modal";
import type { NewVillageCode, VillageCode } from "@/db/schema/villageCodes";
import { DEFAULT_FORM, FormFields } from "@/types/village-codes";
import {
  villageCodeFormSchema,
  type VillageCodeFormInput,
  type VillageCodeFormValues,
} from "@/lib/validation/villageCodes";
import {
  FormProvider,
  useForm,
  SubmitHandler,
  useWatch,
} from "react-hook-form";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { useSaveOnWrite } from "@/hooks/useSaveOnWrite";
import { useFormMutation } from "@/hooks/useFormMutation";
import { useEffect } from "react";
import { Button } from "@/components/interactive/Button/Button";
import ModalToast from "@/components/interactive/ModalToast";

type ChangeModalProps =
  | { onClose: () => void; mode: "new"; code?: never }
  | { onClose: () => void; mode: "edit"; code: VillageCode };

export default function ChangeModal({ onClose, mode, code }: ChangeModalProps) {
  const utils = trpc.useUtils();
  const [formData, setFormData, clearFormData] = useSaveOnWrite<NewVillageCode>(
    "village-codes-form",
    DEFAULT_FORM,
    [], // No dependencies
  );

  const isEditing = mode === "edit";

  // only use the saved data when creating a village code
  const currentValues = isEditing
    ? code
    : {
        name: formData.name,
        code: formData.code,
        colorHex: formData.colorHex,
        isVisible: formData.isVisible ?? true,
      };

  const form = useForm<VillageCodeFormInput, unknown, VillageCodeFormValues>({
    values: currentValues,
    resolver: zodResolver(villageCodeFormSchema),
  });
  const { isDirty } = form.formState;

  const watchedColor = useWatch({
    name: "colorHex",
    defaultValue: DEFAULT_FORM.colorHex,
    control: form.control,
  });

  // Useful link for subscription mechanism: https://react-hook-form.com/docs/useform/subscribe
  useEffect(() => {
    if (isEditing) return;

    return form.subscribe({
      formState: {
        values: true,
      },
      callback: ({ values }) => {
        setFormData({
          name: values?.name ?? DEFAULT_FORM.name,
          code: values?.code ?? DEFAULT_FORM.code,
          colorHex: values?.colorHex ?? DEFAULT_FORM.colorHex,
          isVisible: values?.isVisible ?? DEFAULT_FORM.isVisible,
        });
      },
    });
  }, [form, isEditing, setFormData]);

  const createMutation = useFormMutation<FormFields>(
    trpc.villageCodesRouter.create.useMutation,
    {
      successMessage: "Village code created!",
      errorMessage: "Unable to create village code.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.villageCodesRouter.list.invalidate(),
      onSuccess: () => {
        form.reset();
        clearFormData();
        onClose();
      },
    },
  );

  const updateMutation = useFormMutation<FormFields & { id: number }>(
    trpc.villageCodesRouter.update.useMutation,
    {
      successMessage: "Village code updated!",
      errorMessage: "Unable to update village code.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.villageCodesRouter.list.invalidate(),
      onSuccess: () => {
        form.reset();
        onClose();
      },
    },
  );

  const handleSubmit: SubmitHandler<VillageCodeFormValues> = async (data) => {
    if (mode === "edit") {
      if (isDirty) {
        updateMutation.mutate({ ...data, id: code.id });
      } else {
        toast.error("Fields not changed!", { toasterId: "modal" });
      }
    } else {
      createMutation.mutate(data);
    }
  };

  return (
    <Modal
      title={mode === "edit" ? "Edit Village Code" : "New Village Code"}
      onClose={onClose}
    >
      <ModalToast />
      <FormProvider {...form}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit(handleSubmit)(e);
          }}
        >
          <RHFInput
            name="code"
            label="Code"
            type="text"
            placeholder="e.g. V001"
            required
          />
          <RHFInput
            name="name"
            label="Name"
            type="text"
            placeholder="Central Village"
            required
          />
          <div className="flex gap-2 mt-1 items-end mb-4">
            <RHFInput
              name="colorHex"
              label="Color"
              type="color"
              className="w-full"
            />
            <input
              id="color-value"
              readOnly
              value={watchedColor}
              className="h-10 block w-full rounded-md border border-slate-300 px-3 bg-slate-50 text-slate-500"
            />
          </div>
          <RHFInput
            name="isVisible"
            label="Is Visible?"
            type="checkbox"
            className="flex flex-row-reverse"
          />
          <div className="flex gap-3 mt-6 justify-center">
            <Button
              colour="red"
              onClick={onClose}
              title="Cancel"
              className="w-full"
            />
            <Button
              colour="emerald"
              title="Save"
              className="w-full"
              type="submit"
            />
          </div>
        </form>
      </FormProvider>
    </Modal>
  );
}
