import toast from "react-hot-toast";
import { HiChevronDown } from "react-icons/hi2";
import { formatRunDate, formatRunTime } from "@/lib/utils/referralRun";
import { trpc } from "@/utils/trpc";

const NOT_SCHEDULED = "";

/**
 * Bus run dropdown for a referral. Saves on change and refreshes the referral
 * list and detail queries so every view shows the new run.
 *
 * Only active runs can be picked, but the run already saved is kept so it still
 * shows if it has since been deactivated.
 */
export function ReferralRunDropdown({
  referralId,
  referralRunId,
}: {
  referralId: number;
  referralRunId: number | null;
}) {
  const { data: runs } = trpc.referralRunsRouter.list.useQuery();

  const utils = trpc.useUtils();
  const updateRun = trpc.referralRouter.updateRun.useMutation({
    onSuccess: async () => {
      await Promise.all([
        utils.referralRouter.list.invalidate(),
        utils.referralRouter.getById.invalidate({ id: referralId }),
      ]);
      toast.success("Bus run updated");
    },
    onError: () => toast.error("Failed to update bus run"),
  });

  const options = (runs ?? [])
    .filter((run) => run.isAcceptingNewReferrals || run.id === referralRunId)
    .map((run) => {
      const label = `${formatRunDate(run.date)} · ${formatRunTime(run.time)}`;
      return {
        value: String(run.id),
        label: run.isAcceptingNewReferrals ? label : `${label} (inactive)`,
      };
    });

  return (
    <label className="relative block">
      <span className="sr-only">Bus run</span>
      <select
        value={referralRunId === null ? NOT_SCHEDULED : String(referralRunId)}
        // Until the runs load, the saved run has no option to show.
        disabled={!runs || updateRun.isPending}
        onChange={(e) =>
          updateRun.mutate({
            id: referralId,
            referralRunId:
              e.target.value === NOT_SCHEDULED ? null : Number(e.target.value),
          })
        }
        className="w-full cursor-pointer appearance-none rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-9 text-sm text-slate-900 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-400 disabled:cursor-wait disabled:bg-slate-100 disabled:text-slate-500"
      >
        <option value={NOT_SCHEDULED}>Not scheduled</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <HiChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
    </label>
  );
}
