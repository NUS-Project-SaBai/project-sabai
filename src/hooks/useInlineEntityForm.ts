import { type AnyFormApi } from "@tanstack/react-form";
import toast from "react-hot-toast";
import { useMachine } from "@/lib/machines/machine";
import {
  inlineEditMachine,
  isConfirmingDelete,
  isInlineEditing,
} from "@/lib/machines/inlineEdit";
import { hasChanges, NOTHING_CHANGED_MESSAGE } from "@/lib/machines/saveDialog";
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
 * States: `src/lib/machines/inlineEdit.ts`.
 *
 * - Save is one request per click: the row is `saving` from the click,
 *   through validation and the request, until the refreshed row is back.
 * - Cancel is disabled while saving; a failed update stays in edit mode with
 *   the user's values so they can retry.
 * - The delete confirmation cannot be dismissed while the delete runs.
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
  const [state, send] = useMachine(inlineEditMachine);

  const updateMutation = useFormMutation(config.update.useMutation, {
    successMessage: config.update.successMessage,
    errorMessage: config.update.errorMessage,
    onSuccess: () => {
      // Leave edit mode once the refreshed row is back, so the row never
      // flashes its old values; then re-sync the form with it.
      void Promise.resolve(config.update.invalidate?.())
        .catch(() => undefined)
        .finally(() => {
          form.reset();
          send({ type: "saved" });
        });
    },
    onError: () => send({ type: "saveFailed" }),
  });

  const deleteMutation = useFormMutation(config.delete.useMutation, {
    successMessage: config.delete.successMessage,
    errorMessage: config.delete.errorMessage,
    invalidate: config.delete.invalidate,
    onSuccess: () => send({ type: "deleted" }),
    onError: () => send({ type: "deleteFailed" }),
  });

  const save = () => {
    if (state.kind !== "editing") return;
    if (!hasChanges(form.state.values, form.options.defaultValues)) {
      toast.error(NOTHING_CHANGED_MESSAGE);
      return;
    }

    send({ type: "save" });
    void (async () => {
      // Validate as `handleSubmit` would, so errors land under each control.
      await form.validateAllFields("submit");
      await form.validate("submit");
      if (!form.state.isFieldsValid || !form.state.isValid) {
        send({ type: "invalid" });
        return;
      }

      updateMutation.mutate(
        config.update.toVariables(form.state.values as TValues),
      );
    })();
  };

  return {
    state,
    isEditing: isInlineEditing(state),
    isDeleting: isConfirmingDelete(state),
    isUpdatePending: state.kind === "saving",
    isDeletePending: state.kind === "deleting",
    /** Cancel would discard edits; not while they are being saved. */
    canCancel: state.kind === "editing",
    startEdit: () => send({ type: "edit" }),
    cancelEdit: () => {
      if (state.kind !== "editing") return;
      form.reset();
      send({ type: "cancel" });
    },
    requestDelete: () => send({ type: "requestDelete" }),
    closeDelete: () => {
      if (state.kind === "confirmDelete") send({ type: "cancel" });
    },
    save,
    confirmDelete: () => {
      if (state.kind !== "confirmDelete") return;
      send({ type: "confirm" });
      deleteMutation.mutate(config.delete.toVariables());
    },
  };
}
