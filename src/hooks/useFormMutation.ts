import toast, { type ToastOptions } from "react-hot-toast";
import { mapTRPCErrorToUserMessage } from "@/lib/utils/trpc-errors";

/** The shape of a tRPC `useMutation` hook, typed only as far as we use it. */
export type FormMutationHook<TVariables> = (options: {
  onSuccess?: () => void;
  onError?: (error: unknown) => void;
}) => {
  mutate: (variables: TVariables) => void;
  isPending: boolean;
};

export type FormMutationOptions = {
  successMessage: string;
  /**
   * Error toast, unless the server sent a user-facing message (see
   * `mapTRPCErrorToUserMessage`).
   */
  errorMessage: string;
  /** Run on success, e.g. a tRPC `invalidate()` call. */
  invalidate?: () => void | Promise<unknown>;
  /** Toaster for the error toast; modals use `{ toasterId: "modal" }`. */
  errorToast?: Pick<ToastOptions, "toasterId">;
  onSuccess?: () => void;
  onError?: () => void;
};

/**
 * Runs a tRPC mutation with the shared policy: success toast and cache
 * invalidation, or a logged error and an error toast.
 *
 * @example
 * ```tsx
 * const createMutation = useFormMutation(trpc.partner.create.useMutation, {
 *   successMessage: "Successfully created!",
 *   errorMessage: "An error has occurred.",
 *   invalidate: () => utils.partner.list.invalidate(),
 *   onSuccess: closeModal,
 * });
 * ```
 */
export function useFormMutation<TVariables>(
  useMutation: FormMutationHook<TVariables>,
  options: FormMutationOptions,
) {
  return useMutation({
    onSuccess: () => {
      toast.success(options.successMessage);
      void options.invalidate?.();
      options.onSuccess?.();
    },
    onError: (error) => {
      // loggerLink only logs in development; this is the production trace.
      console.error(error);
      toast.error(
        mapTRPCErrorToUserMessage(error, { fallback: options.errorMessage }),
        options.errorToast,
      );
      options.onError?.();
    },
  });
}
