import { useState } from "react";
import { useSelector } from "@tanstack/react-form";
import { trpc } from "@/utils/trpc";
import toast from "react-hot-toast";
import { useAppForm } from "@/components/form/app-form";
import Modal from "@/components/interactive/Modal";
import type { NewVillageCode, VillageCode } from "@/db/schema/villageCodes";
import { DEFAULT_FORM, FormFields } from "@/types/village-codes";
import { villageCodeFormSchema } from "@/lib/validation/villageCodes";
import { useFormMutation } from "@/hooks/useFormMutation";
import { useMachine } from "@/lib/machines/machine";
import {
  canCloseDialog,
  canSubmitDialog,
  hasChanges,
  NOTHING_CHANGED_MESSAGE,
  OPEN_DIALOG,
  saveDialogMachine,
} from "@/lib/machines/saveDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import ModalToast from "@/components/interactive/ModalToast";

type ChangeModalProps =
  | { onClose: () => void; mode: "new"; code?: never }
  | { onClose: () => void; mode: "edit"; code: VillageCode };

/** Where an unsaved new code is kept, so closing the dialog loses nothing. */
const DRAFT_KEY = "village-codes-form";

function readDraft(): NewVillageCode {
  try {
    const stored = window.localStorage.getItem(DRAFT_KEY);
    return stored ? { ...DEFAULT_FORM, ...JSON.parse(stored) } : DEFAULT_FORM;
  } catch {
    return DEFAULT_FORM;
  }
}

// Written on every change (not debounced), so a draft closed a moment after
// typing still has the last keystroke.
function writeDraft(values: NewVillageCode) {
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(values));
  } catch {
    // Storage full or blocked: the draft is a convenience only.
  }
}

function clearDraft() {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Nothing to clear.
  }
}

/**
 * Create or edit a village code. Open while mounted; closing is blocked while
 * saving (`saveDialog` machine), and a new code resumes its saved draft.
 */
export default function ChangeModal({ onClose, mode, code }: ChangeModalProps) {
  const utils = trpc.useUtils();
  const [dialog, send] = useMachine(saveDialogMachine, OPEN_DIALOG);
  const canClose = canCloseDialog(dialog);
  const isEditing = mode === "edit";

  // Read once: the form owns the values after that.
  const [initialValues] = useState<FormFields>(() => {
    if (isEditing) {
      return {
        code: code.code,
        name: code.name,
        colorHex: code.colorHex,
        isVisible: code.isVisible,
      };
    }
    const draft = readDraft();
    return {
      name: draft.name,
      code: draft.code,
      colorHex: draft.colorHex ?? DEFAULT_FORM.colorHex!,
      isVisible: draft.isVisible ?? true,
    };
  });

  const form = useAppForm({
    defaultValues: initialValues,
    validators: { onChange: villageCodeFormSchema },
    listeners: {
      // Persist the new-code draft as it is typed; editing never overwrites it.
      onChange: ({ formApi }) => {
        if (isEditing) return;
        const values = formApi.state.values;
        writeDraft({
          name: values.name ?? DEFAULT_FORM.name,
          code: values.code ?? DEFAULT_FORM.code,
          colorHex: values.colorHex ?? DEFAULT_FORM.colorHex,
          isVisible: values.isVisible ?? DEFAULT_FORM.isVisible,
        });
      },
    },
    onSubmit: ({ value }) => {
      if (!canSubmitDialog(dialog)) return;
      if (isEditing && !hasChanges(value, initialValues)) {
        toast.error(NOTHING_CHANGED_MESSAGE, { toasterId: "modal" });
        return;
      }
      const data = villageCodeFormSchema.parse(value);
      send({ type: "submit" });
      if (mode === "edit") {
        updateMutation.mutate({ ...data, id: code.id });
      } else {
        createMutation.mutate(data);
      }
    },
  });

  const watchedColor = useSelector(
    form.store,
    (state) => state.values.colorHex,
  );

  const createMutation = useFormMutation<FormFields>(
    trpc.villageCodesRouter.create.useMutation,
    {
      successMessage: "Village code created!",
      errorMessage: "Unable to create village code.",
      errorToast: { toasterId: "modal" },
      invalidate: () => utils.villageCodesRouter.list.invalidate(),
      onSuccess: () => {
        clearDraft();
        send({ type: "succeeded" });
        onClose();
      },
      onError: () => send({ type: "failed" }),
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
        send({ type: "succeeded" });
        onClose();
      },
      onError: () => send({ type: "failed" }),
    },
  );

  const requestClose = () => {
    if (canClose) onClose();
  };

  return (
    <Modal
      title={isEditing ? "Edit Village Code" : "New Village Code"}
      onClose={requestClose}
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
          <Button
            type="button"
            variant="outline"
            disabled={!canClose}
            onClick={requestClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={!canSubmitDialog(dialog)}>
            {dialog.kind === "saving" ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
