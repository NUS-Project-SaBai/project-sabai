import { useEffect, useEffectEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { saBaiAPIEndpointsBroadcastsListGetEndpointQueryOptions } from "@sabai/sdk/hooks";
import { apiConfig } from "@/lib/api/config";
import { BROADCAST_STREAM_PATH } from "@/lib/constants/broadcasts";
import type { BroadcastNotification } from "@/lib/validation/broadcasts";
import { connectBroadcastStream } from "./broadcastStream";

/**
 * Subscribes to the broadcast server-sent events stream while mounted and
 * closes it on unmount. The session cookie is same-origin (the API is reached
 * through the /api rewrite), so no token handling is needed.
 */
export function useBroadcastListener({
  onBroadcast,
}: {
  /** Called for every valid published broadcast. */
  onBroadcast: (broadcast: BroadcastNotification) => void;
}) {
  const queryClient = useQueryClient();
  const handleBroadcast = useEffectEvent(onBroadcast);

  useEffect(() => {
    if (typeof EventSource === "undefined") return;
    return connectBroadcastStream({
      url: `${apiConfig.baseURL}${BROADCAST_STREAM_PATH}`,
      onBroadcast: (broadcast) => handleBroadcast(broadcast),
      fetchSince: (sinceId) =>
        queryClient.fetchQuery({
          ...saBaiAPIEndpointsBroadcastsListGetEndpointQueryOptions(
            { query: { since: sinceId } },
            apiConfig,
          ),
          staleTime: 0,
        }),
    });
  }, [queryClient]);
}
