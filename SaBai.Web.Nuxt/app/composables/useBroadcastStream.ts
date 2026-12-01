import { useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import type { BroadcastItem } from '~/composables/useBroadcasts'

/**
 * Shows a toast for every clinic broadcast published while the app is open.
 *
 * Listens to the API's server-sent event stream. The browser reconnects by itself, so after a
 * gap the history is refetched to pick up anything published meanwhile (without toasting it).
 */
export function useBroadcastStream() {
  const queryClient = useQueryClient()
  let source: EventSource | undefined
  let seen: string | undefined

  function show(broadcast: BroadcastItem) {
    const options = { description: broadcast.body, duration: broadcast.severity === 'critical' ? Infinity : 10_000 }
    if (broadcast.severity === 'critical')
      toast.error(broadcast.title, options)
    else if (broadcast.severity === 'warning')
      toast.warning(broadcast.title, options)
    else
      toast.info(broadcast.title, options)
  }

  function onBroadcast(event: MessageEvent<string>) {
    let broadcast: BroadcastItem
    try {
      broadcast = JSON.parse(event.data) as BroadcastItem
    }
    catch {
      return
    }
    if (broadcast.id === seen)
      return
    seen = broadcast.id
    show(broadcast)
    queryClient.invalidateQueries({ queryKey: queryKeys.broadcasts() })
  }

  onMounted(() => {
    if (typeof EventSource === 'undefined')
      return
    source = new EventSource(`${apiConfig.baseURL}/broadcasts/stream`, { withCredentials: true })
    source.addEventListener('broadcast', onBroadcast as EventListener)
    // Reopened after a drop: anything published meanwhile is in the history.
    source.addEventListener('open', () => queryClient.invalidateQueries({ queryKey: queryKeys.broadcasts() }))
  })

  onBeforeUnmount(() => source?.close())
}
