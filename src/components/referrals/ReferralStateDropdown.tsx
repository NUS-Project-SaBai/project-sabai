import { ChevronDown } from "lucide-react";
import { cn } from "cn";
import { trpc } from "@/utils/trpc";
import { useFormMutation } from "@/hooks/useFormMutation";
import {
  REFERRAL_STATES,
  type ReferralState,
} from "@/lib/constants/referralStates";

/** New needs attention, Seen is in progress, Completed is done. */
export const REFERRAL_STATE_CLASS: Record<ReferralState, string> = {
  New: "border-warning-border bg-warning-subtle text-warning",
  Seen: "border-band-border bg-accent text-accent-foreground",
  Completed: "border-success/40 bg-success-subtle text-success",
};

/**
 * Changes a referral's status as soon as one is picked. A native select, so
 * phones get their own picker. Tinted by status so a list scans by colour.
 */
export function ReferralStateDropdown({
  referralId,
  referralState,
  label = "Referral status",
  className,
}: {
  referralId: number;
  referralState: ReferralState;
  /** Accessible name; name the patient when there is one per row. */
  label?: string;
  className?: string;
}) {
  const utils = trpc.useUtils();
  const updateState = useFormMutation<{
    id: number;
    referralState: ReferralState;
  }>(trpc.referralRouter.updateState.useMutation, {
    successMessage: "Referral status updated",
    errorMessage: "Failed to update referral status",
    invalidate: () =>
      Promise.all([
        utils.referralRouter.getById.invalidate({ id: referralId }),
        utils.referralRouter.list.invalidate(),
      ]),
  });

  return (
    <label className={cn("relative z-[1] block font-normal", className)}>
      <span className="sr-only">{label}</span>
      <select
        value={referralState}
        disabled={updateState.isPending}
        onChange={(e) =>
          updateState.mutate({
            id: referralId,
            referralState: e.target.value as ReferralState,
          })
        }
        className={cn(
          "h-8 w-full cursor-pointer appearance-none border py-0 pr-8 pl-2.5 text-sm font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-wait disabled:opacity-60 touch:h-11 touch:text-base",
          REFERRAL_STATE_CLASS[referralState],
        )}
      >
        {REFERRAL_STATES.map((state) => (
          <option key={state} value={state}>
            {state}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 opacity-70"
      />
    </label>
  );
}
