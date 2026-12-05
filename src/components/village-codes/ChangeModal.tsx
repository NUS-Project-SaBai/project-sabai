import { useEffect, useState } from "react";
import { useSelector } from "@tanstack/react-form";
import { trpc } from "@/utils/trpc";
import toast from "react-hot-toast";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import type { NewVillageCode, VillageCode } from "@/db/schema/villageCodes";
import { DEFAULT_FORM, FormFields } from "@/types/village-codes";
import { villageCodeFormSchema } from "@/lib/validation/villageCodes";
import { useSaveOnWrite } from "@/hooks/useSaveOnWrite";
import { useFormMutation } from "@/hooks/useFormMutation";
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
    ? {
        code: code.code,
        name: code.name,
        colorHex: code.colorHex,
        isVisible: code.isVisible,
      }
    : {
        name: formData.name,
        code: formData.code,
        colorHex: formData.colorHex,
        isVisible: formData.isVisible ?? true,
      };

  // Snapshot the starting values once. The draft is persisted below; feeding
  // it back into defaultValues while typing would reset the form.
  const [initialValues] = useState(currentValues);

  const form = useAppForm({
    defaultValues: initialValues,
    validators: { onChange: villageCodeFormSchema },
    onSubmit: ({ value }) => {
      const data = villageCodeFormSchema.parse(value);
      if (mode === "edit") {
        if (isDirty) {
          updateMutation.mutate({ ...data, id: code.id });
        } else {
          toast.error("Fields not changed!", { toasterId: "modal" });
        }
      } else {
        createMutation.mutate(data);
      }
    },
  });

  const isDirty = useSelector(form.store, (state) => state.isDirty);
  const watchedColor = useSelector(
    form.store,
    (state) => state.values.colorHex,
  );

  // Persist the draft of a new code as it is typed (the edit form never
  // overwrites the saved draft). Mirrors the old `form.subscribe` on values.
  useEffect(() => {
    if (isEditing) return;

    let previousValues = form.state.values;
    const subscription = form.store.subscribe(() => {
      const values = form.state.values;
      if (values === previousValues) return;
      previousValues = values;

      setFormData({
        name: values.name ?? DEFAULT_FORM.name,
        code: values.code ?? DEFAULT_FORM.code,
        colorHex: values.colorHex ?? DEFAULT_FORM.colorHex,
        isVisible: values.isVisible ?? DEFAULT_FORM.isVisible,
      });
    });

    return () => subscription.unsubscribe();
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

  return (
    <Modal
      title={mode === "edit" ? "Edit Village Code" : "New Village Code"}
      onClose={onClose}
    >
      <ModalToast />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <form.AppField name="code">
          {(field) => (
            <field.TextField label="Code" placeholder="e.g. V001" required />
          )}
        </form.AppField>
        <form.AppField name="name">
          {(field) => (
            <field.TextField
              label="Name"
              placeholder="Central Village"
              required
            />
          )}
        </form.AppField>
        <div className="flex gap-2 mt-1 items-end mb-4">
          <form.AppField name="colorHex">
            {(field) => (
              <field.TextField label="Color" type="color" className="w-full" />
            )}
          </form.AppField>
          <input
            id="color-value"
            readOnly
            value={watchedColor}
            className="h-10 block w-full rounded-md border border-slate-300 px-3 bg-slate-50 text-slate-500"
          />
        </div>
        <form.AppField name="isVisible">
          {(field) => (
            <field.CheckboxField
              label="Is Visible?"
              className="flex flex-row-reverse"
            />
          )}
        </form.AppField>
        <div className="flex gap-3 mt-6 justify-center">
          <Button
            colour="white"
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
    </Modal>
  );
}
