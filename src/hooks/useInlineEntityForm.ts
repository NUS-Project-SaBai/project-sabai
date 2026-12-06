import { useState } from "react";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import toast from "react-hot-toast";
import {
  useFormMutation,
  type FormMutationHook,
  type ToastTarget,
} from "./useFormMutation";

export type InlineMutationConfig<TValues extends FieldValues, TVariables> = {
  useMutation: FormMutationHook<TVariables>;
  /** Maps the current form values to the mutation's input. */
  toVariables: (values: TValues) => TVariables;
  successMessage: string;
  errorMessage: string;
  invalidate?: () => void | Promise<unknown>;
  successToast?: ToastTarget;
  errorToast?: ToastTarget;
};

export type InlineDeleteConfig<TVariables> = {
  useMutation: FormMutationHook<TVariables>;
  /** Builds the delete input (usually just the row id). */
  toVariables: () => TVariables;
  successMessage: string;
  errorMessage: string;
  invalidate?: () => void | Promise<unknown>;
  successToast?: ToastTarget;
  errorToast?: ToastTarget;
};

/**
 * Shared inline-row edit machine: view/edit/delete state, dirty detection,
 * pending gating, cancel-restore, toasts and cache invalidation.
 *
 * Each row supplies its own form (schema + defaults from
 * `@/lib/validation/*`) and payload mappers, keeping the JSX a thin layout
 * adapter while the behaviour stays identical across entities.
 *
 * Behaviour notes:
 * - Save is gated by the mutation's `isPending`, not `formState.isSubmitting`,
 *   so the button stays disabled for the whole network call.
 * - Change detection uses `formState.isDirty`, which compares against the
 *   trimmed form defaults (so nullable columns and string/number coercions
 *   cannot produce false "changed" results).
 * - A failed update keeps the row in edit mode and keeps the user's values so
 *   they can retry; only a successful update leaves edit mode.
 */
export function useInlineEntityForm<
  TValues extends FieldValues,
  TUpdateVariables,
  TDeleteVariables,
>(
  form: UseFormReturn<TValues>,
  config: {
    update: InlineMutationConfig<TValues, TUpdateVariables>;
    delete: InlineDeleteConfig<TDeleteVariables>;
    /** Defaults to "No form field changed!". */
    noChangesMessage?: string;
  },
) {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  // Reading `isDirty` subscribes the row to dirty changes, so the value is
  // fresh when Save runs (and the button re-renders when it flips).
  const { isDirty } = form.formState;

  const updateMutation = useFormMutation(config.update.useMutation, {
    successMessage: config.update.successMessage,
    errorMessage: config.update.errorMessage,
    invalidate: config.update.invalidate,
    successToast: config.update.successToast,
    errorToast: config.update.errorToast,
    onSuccess: () => setIsEditing(false),
  });

  const deleteMutation = useFormMutation(config.delete.useMutation, {
    successMessage: config.delete.successMessage,
    errorMessage: config.delete.errorMessage,
    invalidate: config.delete.invalidate,
    successToast: config.delete.successToast,
    errorToast: config.delete.errorToast,
    // Close the dialog once the request settles, whatever the outcome.
    onSuccess: () => setIsDeleting(false),
    onError: () => setIsDeleting(false),
    onSettled: () => setIsDeleting(false),
  });

  const save = form.handleSubmit((values) => {
    if (!isDirty) {
      toast.error(config.noChangesMessage ?? "No form field changed!");
      return;
    }

    updateMutation.mutate(config.update.toVariables(values));
  });

  return {
    isEditing,
    isDeleting,
    isUpdatePending: updateMutation.isPending,
    isDeletePending: deleteMutation.isPending,
    startEdit: () => setIsEditing(true),
    cancelEdit: () => {
      form.reset();
      setIsEditing(false);
    },
    requestDelete: () => setIsDeleting(true),
    closeDelete: () => setIsDeleting(false),
    save,
    confirmDelete: () => deleteMutation.mutate(config.delete.toVariables()),
  };
}
