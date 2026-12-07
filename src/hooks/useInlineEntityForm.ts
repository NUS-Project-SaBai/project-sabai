import { useState } from "react";
import { useSelector, type AnyFormApi } from "@tanstack/react-form";
import toast from "react-hot-toast";
import {
  useFormMutation,
  type FormMutationHook,
  type FormMutationOptions,
} from "./useFormMutation";

type MutationConfig<TVariables> = Pick<
  FormMutationOptions,
  "successMessage" | "errorMessage" | "invalidate"
> & { useMutation: FormMutationHook<TVariables> };

/**
 * View/edit/delete state for an editable table row backed by its own form.
 *
 * Save is gated on the mutation's `isPending` (not `isSubmitting`) so the
 * button stays disabled for the whole request. A failed update stays in edit
 * mode with the user's values so they can retry.
 */
export function useInlineEntityForm<
  TValues,
  TUpdateVariables,
  TDeleteVariables,
>(
  form: AnyFormApi,
  config: {
    update: MutationConfig<TUpdateVariables> & {
      toVariables: (values: TValues) => TUpdateVariables;
    };
    delete: MutationConfig<TDeleteVariables> & {
      toVariables: () => TDeleteVariables;
    };
  },
) {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isDirty = useSelector(form.store, (state) => state.isDirty);
  const closeDelete = () => setIsDeleting(false);

  const updateMutation = useFormMutation(config.update.useMutation, {
    successMessage: config.update.successMessage,
    errorMessage: config.update.errorMessage,
    invalidate: config.update.invalidate,
    onSuccess: () => {
      // Re-sync the form with the refetched row.
      form.reset();
      setIsEditing(false);
    },
  });

  const deleteMutation = useFormMutation(config.delete.useMutation, {
    successMessage: config.delete.successMessage,
    errorMessage: config.delete.errorMessage,
    invalidate: config.delete.invalidate,
    onSuccess: closeDelete,
    onError: closeDelete,
  });

  const save = () => {
    if (!isDirty) {
      toast.error("No form field changed!");
      return;
    }

    void (async () => {
      // Validate as `handleSubmit` would, so errors land under each control.
      await form.validateAllFields("submit");
      await form.validate("submit");
      if (!form.state.isFieldsValid || !form.state.isValid) return;

      updateMutation.mutate(
        config.update.toVariables(form.state.values as TValues),
      );
    })();
  };

  return {
    isEditing,
    isDeleting,
    isUpdatePending: updateMutation.isPending,
    isDeletePending: deleteMutation.isPending,
    canCancel: isEditing,
    startEdit: () => setIsEditing(true),
    cancelEdit: () => {
      form.reset();
      setIsEditing(false);
    },
    requestDelete: () => setIsDeleting(true),
    closeDelete,
    save,
    confirmDelete: () => deleteMutation.mutate(config.delete.toVariables()),
  };
}
