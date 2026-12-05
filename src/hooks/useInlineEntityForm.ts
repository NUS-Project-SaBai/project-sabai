import { useState } from "react";
import { useSelector, type AnyFormApi } from "@tanstack/react-form";
import toast from "react-hot-toast";
import {
  useFormMutation,
  type FormMutationHook,
  type ToastTarget,
} from "./useFormMutation";

export type InlineMutationConfig<TValues, TVariables> = {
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
 * Each row supplies its own TanStack Form instance (schema + defaults from
 * `@/lib/validation/*`) and payload mappers, keeping the JSX a thin layout
 * adapter while the behaviour stays identical across entities.
 *
 * Behaviour notes:
 * - Save is gated by the mutation's `isPending`, not the form's `isSubmitting`,
 *   so the button stays disabled for the whole network call.
 * - Change detection uses the form's `isDirty`, which compares against the
 *   trimmed form defaults (so nullable columns and string/number coercions
 *   cannot produce false "changed" results).
 * - A failed update keeps the row in edit mode and keeps the user's values so
 *   they can retry; only a successful update leaves edit mode.
 */
export function useInlineEntityForm<
  TValues,
  TUpdateVariables,
  TDeleteVariables,
>(
  form: AnyFormApi,
  config: {
    update: InlineMutationConfig<TValues, TUpdateVariables>;
    delete: InlineDeleteConfig<TDeleteVariables>;
    /** Defaults to "No form field changed!". */
    noChangesMessage?: string;
  },
) {
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  // Subscribing to `isDirty` keeps the value fresh when Save runs (and
  // re-renders the button when it flips).
  const isDirty = useSelector(form.store, (state) => state.isDirty);

  const updateMutation = useFormMutation(config.update.useMutation, {
    successMessage: config.update.successMessage,
    errorMessage: config.update.errorMessage,
    invalidate: config.update.invalidate,
    successToast: config.update.successToast,
    errorToast: config.update.errorToast,
    onSuccess: () => {
      // Keep the form in sync with the refetched row once the page re-renders,
      // matching the old `values`-driven reset.
      form.reset();
      setIsEditing(false);
    },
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

  const save = () => {
    if (!isDirty) {
      toast.error(config.noChangesMessage ?? "No form field changed!");
      return;
    }

    void (async () => {
      // Run the same validation `handleSubmit` would, without tying the
      // mutation to a form-level onSubmit: field errors still land under the
      // right control.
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
