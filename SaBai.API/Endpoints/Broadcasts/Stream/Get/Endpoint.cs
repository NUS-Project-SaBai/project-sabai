using FastEndpoints;
using SaBai.API.Auth;
using SaBai.API.Push;
using SaBai.API.Endpoints.Broadcasts.List.Get;

namespace SaBai.API.Endpoints.Broadcasts.Stream.Get;

public sealed class Endpoint(BroadcastHub hub) : EndpointWithoutRequest
{
    public override void Configure()
    {
        Get("/broadcasts/stream");
        Roles(StaffRoles.Authenticated);
        Summary(s =>
            s.Summary =
                "Server-sent events: one `broadcast` event per broadcast published while connected"
        );
    }

    public override Task HandleAsync(CancellationToken ct) =>
        Send.EventStreamAsync("broadcast", hub.SubscribeAsync(ct), ct);
}
