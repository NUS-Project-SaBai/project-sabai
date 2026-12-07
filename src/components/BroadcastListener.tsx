import { showBroadcastToast } from "@/components/BroadcastToast";
import { BROADCAST_LIST_DEFAULT_LIMIT } from "@/lib/constants/broadcasts";
import { useSession } from "@/lib/context/SessionContext";
import { useBroadcastListener } from "@/lib/hooks/useBroadcastListener";
import { trpc } from "@/utils/trpc";

/**
 * Toasts each live broadcast and writes it into the cached history, since the
 * payload is already a complete list row. With no cached history, invalidate
 * so the next visit fetches it. Each (re)subscription invalidates the history
 * too, so broadcasts sent while the channel was down are backfilled.
 */
export default function BroadcastListener() {
  const { session } = useSession();
  const utils = trpc.useUtils();

  useBroadcastListener({
    accessToken: session?.access_token ?? null,
    onSubscribed: () => void utils.broadcastsRouter.list.invalidate(),
    onBroadcast: (broadcast) => {
      showBroadcastToast(broadcast);

      const list = utils.broadcastsRouter.list;
      const cached = list.getData(undefined);
      if (cached === undefined) {
        void list.invalidate();
        return;
      }

      // Match the router: newest first, capped at the default limit. Filter in
      // case a refetch already picked up this row.
      list.setData(
        undefined,
        [broadcast, ...cached.filter((row) => row.id !== broadcast.id)].slice(
          0,
          BROADCAST_LIST_DEFAULT_LIMIT,
        ),
      );
    },
  });

  return null;
}
