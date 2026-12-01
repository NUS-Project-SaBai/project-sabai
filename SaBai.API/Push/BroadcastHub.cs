using System.Collections.Concurrent;
using System.Runtime.CompilerServices;
using System.Threading.Channels;
using SaBai.API.Endpoints.Broadcasts.List.Get;

namespace SaBai.API.Push;

/// <summary>
/// Fans a newly published broadcast out to every open <c>GET /broadcasts/stream</c> connection.
/// It lives in memory, so it reaches clients connected to this API instance only; a client that
/// reconnects catches up with <c>GET /broadcasts?since=</c>.
/// </summary>
public sealed class BroadcastHub
{
    private readonly ConcurrentDictionary<Guid, Channel<Response>> _subscribers = new();

    public void Publish(Response broadcast)
    {
        foreach (var channel in _subscribers.Values)
        {
            channel.Writer.TryWrite(broadcast);
        }
    }

    /// <summary>Yields broadcasts published after the call, until <paramref name="ct"/> is cancelled.</summary>
    public async IAsyncEnumerable<Response> SubscribeAsync([EnumeratorCancellation] CancellationToken ct)
    {
        var id = Guid.NewGuid();
        // A slow client drops its oldest unread broadcast instead of growing without bound.
        var channel = Channel.CreateBounded<Response>(
            new BoundedChannelOptions(32) { FullMode = BoundedChannelFullMode.DropOldest, SingleReader = true }
        );
        _subscribers[id] = channel;
        try
        {
            await foreach (var broadcast in channel.Reader.ReadAllAsync(ct))
            {
                yield return broadcast;
            }
        }
        finally
        {
            _subscribers.TryRemove(id, out _);
        }
    }
}
