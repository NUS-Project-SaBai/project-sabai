import { trpc } from "@/utils/trpc";
import toast from "react-hot-toast";
import Modal from "@/components/interactive/Modal";
import type { NewVillageCode } from "@/db/schema/villageCodes";
import { DEFAULT_FORM, FormFields } from "@/types/village-codes";
import {
  FormProvider,
  useForm,
  SubmitHandler,
  useWatch,
} from "react-hook-form";
import { RHFInput } from "@/components/interactive/RHF/RHFInput";
import { useSaveOnWrite } from "@/hooks/useSaveOnWrite";
import { useEffect } from "react";
import { Button } from "@/components/interactive/Button/Button";
import ModalToast from "@/components/interactive/ModalToast";

export default function ChangeModal({
  onClose,
  activeForm,
}: {
  onClose: () => void;
  activeForm: FormFields | null;
}) {
  const utils = trpc.useUtils();
  const [formData, setFormData, clearFormData] = useSaveOnWrite<NewVillageCode>(
    "village-codes-form",
    DEFAULT_FORM,
    [], // No dependencies
  );

  const isEditing = !!(activeForm && activeForm.id);

  // only use the saved data when creating a village code
  const currentValues = isEditing
    ? activeForm
    : {
        name: formData.name,
        code: formData.code,
        colorHex: formData.colorHex,
        isVisible: formData.isVisible,
      };

  const form = useForm<FormFields>({
    values: currentValues,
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

  const createMutation = trpc.villageCodesRouter.create.useMutation({
    onSuccess: () => {
      utils.villageCodesRouter.list.invalidate();
      form.reset();
      clearFormData();
      onClose();
      toast.success("Village code created!");
    },
    onError: (err) => {
      console.error(err);
      toast.error(
        err.data?.code === "CONFLICT"
          ? err.message
          : "Unable to create village code.",
        { toasterId: "modal" },
      );
    },
  });

  const updateMutation = trpc.villageCodesRouter.update.useMutation({
    onSuccess: () => {
      utils.villageCodesRouter.list.invalidate();
      form.reset();
      onClose();
      toast.success("Village code updated!");
    },
    onError: (err) => {
      console.error(err);
      toast.error(
        err.data?.code === "CONFLICT"
          ? err.message
          : "Unable to update village code.",
        { toasterId: "modal" },
      );
    },
  });

  const handleSubmit: SubmitHandler<FormFields> = async (data) => {
    if (activeForm && activeForm.id) {
      handleEdit(data);
    } else {
      createMutation.mutate(data);
    }
  };

  const handleEdit = async (data: FormFields) => {
    if (isDirty) {
      updateMutation.mutate({
        ...data,
        id: activeForm!.id!, // Non-null assertion operator because handleEdit only gets called by handleSubmit which already does the check
      });
    } else {
      toast.error("Fields not changed!", { toasterId: "modal" });
    }
  };

  return (
    <Modal
      title={activeForm?.id ? "Edit Village Code" : "New Village Code"}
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
