import { useMemo } from "react";
import { partnerHues } from "@/lib/utils/referralPartner";
import { trpc } from "@/utils/trpc";

/**
 * Each partner's hue, keyed by id. Every badge on the page calls this, and
 * React Query shares the one partners request between them.
 */
function usePartnerHues() {
  const { data } = trpc.referralPartnersRouter.list.useQuery();
  return useMemo(() => partnerHues(data ?? []), [data]);
}

/**
 * The partner a referral is sent to, as a pill coloured per partner so the
 * team can tell at a glance who goes where. Grey until the partners load.
 */
export function ReferredToBadge({
  partnerId,
  partnerName,
}: {
  partnerId: string | null;
  partnerName: string | null;
}) {
  const hues = usePartnerHues();

  if (!partnerId || !partnerName) {
    return <span className="text-sm text-slate-500">Not chosen yet</span>;
  }

  const hue = hues.get(partnerId);
  // The same lightness for every hue keeps the text readable on all of them.
  const style =
    hue === undefined
      ? undefined
      : {
          backgroundColor: `hsl(${hue}, 80%, 93%)`,
          color: `hsl(${hue}, 70%, 28%)`,
          borderColor: `hsl(${hue}, 60%, 75%)`,
        };

  return (
    <span
      // Wraps a long name instead of spilling into the next table column; the
      // table cell sets nowrap, so this has to be on the badge itself.
      className="inline-block whitespace-normal break-words rounded-lg border border-slate-300 bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700"
      style={style}
    >
      {partnerName}
    </span>
  );
}
