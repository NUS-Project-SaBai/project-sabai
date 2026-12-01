import { useQueryClient } from "@tanstack/react-query";
import { saBaiAPIEndpointsBroadcastsListGetEndpointQueryKey } from "@sabai/sdk/hooks";
import { showBroadcastToast } from "@/components/BroadcastToast";
import { useBroadcastListener } from "@/lib/hooks/useBroadcastListener";

/**
 * Shows a toast for each live broadcast, and refreshes the broadcast history
 * so /notifications stays current.
 */
export default function BroadcastListener() {
  const queryClient = useQueryClient();

  useBroadcastListener({
    onBroadcast: (broadcast) => {
      showBroadcastToast(broadcast);
      queryClient.invalidateQueries({
        queryKey: saBaiAPIEndpointsBroadcastsListGetEndpointQueryKey(),
      });
    },
  });

  return null;
}
