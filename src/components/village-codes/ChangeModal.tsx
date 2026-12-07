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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ModalToast from "@/components/interactive/ModalToast";

type ChangeModalProps =
  | { onClose: () => void; mode: "new"; code?: never }
  | { onClose: () => void; mode: "edit"; code: VillageCode };

export default function ChangeModal({ onClose, mode, code }: ChangeModalProps) {
  const utils = trpc.useUtils();
  const [formData, setFormData, clearFormData] = useSaveOnWrite<NewVillageCode>(
    "village-codes-form",
    DEFAULT_FORM,
    [],
  );

  const isEditing = mode === "edit";

  // A new code resumes the saved draft.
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

  // Snapshot once: feeding the persisted draft back in while typing would
  // reset the form.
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

  // Persist the new-code draft as it is typed; editing never overwrites it.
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
      title={isEditing ? "Edit Village Code" : "New Village Code"}
      onClose={onClose}
    >
      <ModalToast />
      <form
        className="flex flex-col gap-3"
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
        <div className="flex items-end gap-2">
          <form.AppField name="colorHex">
            {(field) => (
              <field.TextField
                label="Colour"
                type="color"
                className="w-24 shrink-0"
              />
            )}
          </form.AppField>
          <Input
            id="color-value"
            aria-label="Colour hex value"
            readOnly
            value={watchedColor}
            className="h-11 bg-muted font-mono text-muted-foreground"
          />
        </div>
        <form.AppField name="isVisible">
          {(field) => <field.CheckboxField label="Visible for new visits" />}
        </form.AppField>
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-3 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save</Button>
        </div>
      </form>
    </Modal>
  );
}
