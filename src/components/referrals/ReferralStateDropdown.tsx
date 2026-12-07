import { useRef } from "react";
import { cn } from "cn";
import { trpc } from "@/utils/trpc";
import { Combobox } from "@/components/interactive/Combobox";
import { useFormMutation } from "@/hooks/useFormMutation";
import { useMachine } from "@/lib/machines/machine";
import {
  displayedReferralState,
  referralStatusChangeMachine,
} from "@/lib/machines/referralStatusChange";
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
 * Changes a referral's status as soon as one is picked. Tinted by status so a
 * list scans by colour.
 * Shows the picked status while it saves (`referralStatusChange` machine).
 */
export function ReferralStateDropdown({
  referralId,
  referralState,
  label = "Referral status",
  className,
  onSaved,
}: {
  referralId: number;
  referralState: ReferralState;
  /** Accessible name; name the patient when there is one per row. */
  label?: string;
  className?: string;
  /** After a change is saved and the referral refreshed. */
  onSaved?: (referralState: ReferralState) => void;
}) {
  const utils = trpc.useUtils();
  const [change, send] = useMachine(referralStatusChangeMachine);
  // The status being saved, for the outcome handler (which runs with the
  // render from before the pick).
  const picked = useRef<ReferralState | null>(null);
  const updateState = useFormMutation<{
    id: number;
    referralState: ReferralState;
  }>(trpc.referralRouter.updateState.useMutation, {
    successMessage: "Referral status updated",
    errorMessage: "Failed to update referral status",
    onSuccess: () => {
      // Keep showing the picked status until the refreshed referral is back.
      void Promise.all([
        utils.referralRouter.getById.invalidate({ id: referralId }),
        utils.referralRouter.list.invalidate(),
      ])
        .catch(() => undefined)
        .finally(() => {
          if (picked.current) onSaved?.(picked.current);
          send({ type: "settled" });
        });
    },
    onError: () => send({ type: "settled" }),
  });
  const shown = displayedReferralState(change, referralState);

  const pick = (target: ReferralState) => {
    if (change.kind !== "idle" || target === referralState) return;
    picked.current = target;
    send({ type: "pick", current: referralState, target });
    updateState.mutate({ id: referralId, referralState: target });
  };

  return (
    <div className={cn("relative z-[1] block font-normal", className)}>
      <Combobox
        aria-label={label}
        options={REFERRAL_STATES.map((state) => ({
          value: state,
          label: state,
        }))}
        value={shown}
        onChange={pick}
        busy={updateState.isPending || change.kind === "saving"}
        className={cn("font-semibold", REFERRAL_STATE_CLASS[shown])}
      />
    </div>
  );
}
