import { showBroadcastToast } from "@/components/BroadcastToast";
import { BROADCAST_LIST_DEFAULT_LIMIT } from "@/lib/constants/broadcasts";
import { useSession } from "@/lib/context/SessionContext";
import { useBroadcastListener } from "@/lib/hooks/useBroadcastListener";
import { trpc } from "@/utils/trpc";

/**
 * Shows a toast for each live broadcast while a user is signed in, and keeps
 * the broadcast history in sync.
 *
 * The Realtime payload is already a complete list row, so it is written
 * straight into the cached history instead of refetching the whole list for
 * every connected client. When the history is not cached yet (the user is not
 * on /notifications), invalidate so the next visit fetches it.
 */
export default function BroadcastListener() {
  const { session } = useSession();
  const utils = trpc.useUtils();

  useBroadcastListener({
    accessToken: session?.access_token ?? null,
    onBroadcast: (broadcast) => {
      showBroadcastToast(broadcast);

      const list = utils.broadcastsRouter.list;
      const cached = list.getData(undefined);
      if (cached === undefined) {
        void list.invalidate();
        return;
      }

      // The router returns newest first and caps the default list at
      // BROADCAST_LIST_DEFAULT_LIMIT; match both when prepending. Filter first
      // so a refetch that already picked up this row cannot duplicate it.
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
