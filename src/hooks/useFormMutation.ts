import toast, { type ToastOptions } from "react-hot-toast";
import { mapTRPCErrorToUserMessage } from "@/lib/utils/trpc-errors";

/** Where a toast should render, e.g. `{ toasterId: "modal" }` inside a modal. */
export type ToastTarget = Pick<ToastOptions, "toasterId">;

/**
 * The shape of a tRPC `useMutation` hook. Keeping it structural lets
 * `useFormMutation` wrap any router procedure without repeating its data types.
 *
 * The callbacks deliberately type `variables` as `unknown`: a tRPC procedure's
 * input may also accept `FormData`, so the hook is wider than the typed payload
 * we pass to `mutate`. The caller-facing `mutate` stays typed via `TVariables`.
 */
export type FormMutationHook<TVariables> = (options: {
  onSuccess?: (data: unknown, variables: unknown) => void;
  onError?: (error: unknown) => void;
  onSettled?: (data: unknown, error: unknown, variables: unknown) => void;
}) => {
  mutate: (variables: TVariables) => void;
  isPending: boolean;
};

export type FormMutationOptions = {
  /** Toast shown after a successful request. */
  successMessage: string;
  /**
   * Fallback toast shown when the request fails. Server-authored messages for
   * actionable codes (e.g. CONFLICT) take precedence; see
   * `mapTRPCErrorToUserMessage`.
   */
  errorMessage: string;
  /** Query cache refresh run on success, e.g. a tRPC `invalidate()` call. */
  invalidate?: () => void | Promise<unknown>;
  /** Render the success toast in a specific toaster (modals use "modal"). */
  successToast?: ToastTarget;
  /** Render the error toast in a specific toaster (modals use "modal"). */
  errorToast?: ToastTarget;
  onSuccess?: (variables: unknown) => void;
  onError?: (error: unknown) => void;
  onSettled?: (error: unknown) => void;
};

/**
 * Wires a tRPC mutation to the shared toast/invalidate policy:
 * success toast + cache invalidation, console + error toast on failure, and a
 * single place for callers to close their modal or leave edit mode.
 *
 * React Hook Form is deliberately not involved here; this hook is mutation-only
 * so it can be reused by modal forms and inline rows alike.
 *
 * @example
 * ```tsx
 * const createMutation = useFormMutation(trpc.partner.create.useMutation, {
 *   successMessage: "Successfully created!",
 *   errorMessage: "An error has occurred.",
 *   errorToast: { toasterId: "modal" },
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
    onSuccess: (_data, variables) => {
      toast.success(options.successMessage, options.successToast);
      void options.invalidate?.();
      options.onSuccess?.(variables);
    },
    onError: (error) => {
      // The one guaranteed non-development log; loggerLink only prints in
      // development, and callers should not duplicate this.
      console.error(error);
      toast.error(
        mapTRPCErrorToUserMessage(error, { fallback: options.errorMessage }),
        options.errorToast,
      );
      options.onError?.(error);
    },
    onSettled: (_data, error) => {
      options.onSettled?.(error);
    },
  });
}
