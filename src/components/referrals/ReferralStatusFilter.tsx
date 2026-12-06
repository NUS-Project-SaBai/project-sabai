import { cn } from "cn";
import {
  REFERRAL_STATES,
  type ReferralState,
} from "@/lib/constants/referralStates";

/**
 * One cell per status: picks which referrals the list shows and counts how
 * many are in each, so the open workload reads at a glance.
 */
export function ReferralStatusFilter({
  states,
  value,
  onChange,
  isLoading = false,
}: {
  /** The status of every referral, for the counts. */
  states: ReferralState[];
  value: ReferralState | null;
  onChange: (value: ReferralState | null) => void;
  isLoading?: boolean;
}) {
  const count = (state: ReferralState) =>
    states.filter((candidate) => candidate === state).length;
  const open = states.length - count("Completed");

  const cells = [
    {
      key: null,
      label: "All",
      count: states.length,
      detail: `${open} not completed`,
    },
    ...REFERRAL_STATES.map((state) => ({
      key: state,
      label: state,
      count: count(state),
      detail: null,
    })),
  ];

  return (
    <div
      role="group"
      aria-label="Filter by status"
      className="grid grid-cols-2 gap-px border border-border bg-border sm:grid-cols-4"
    >
      {cells.map((cell) => {
        const selected = value === cell.key;
        return (
          <button
            key={cell.label}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(cell.key)}
            className={cn(
              "flex min-w-0 flex-col gap-0.5 bg-card px-3 py-1.5 text-left hover:bg-accent focus-visible:bg-accent focus-visible:outline-none touch:min-h-11",
              selected && "bg-accent shadow-[inset_0_-3px_0_var(--primary)]",
            )}
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-xs font-bold text-chrome touch:text-sm">
                {cell.label}
              </span>
              <span
                className={cn(
                  "text-lg leading-tight font-bold tabular-nums",
                  cell.count === 0 && "text-muted-foreground",
                )}
              >
                {isLoading ? "–" : cell.count}
              </span>
            </span>
            {cell.detail && !isLoading ? (
              <span className="truncate text-xs text-muted-foreground">
                {cell.detail}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
