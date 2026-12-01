using System.Net.Http.Json;
using SaBai.Tests.Support;

namespace SaBai.Tests.Broadcasts;

[ClassDataSource<AppFixture>(Shared = SharedType.PerTestSession)]
[NotInParallel("Broadcasts")]
public sealed class BroadcastStreamTests(AppFixture fixture)
{
    [Test]
    public async Task Stream_PublishedBroadcast_ArrivesAsEvent()
    {
        // Arrange
        var client = fixture.CreateApiClient();
        await client.LoginAsync();
        var title = $"Live {ClinicSetup.Suffix()}";
        using var cts = new CancellationTokenSource(TimeSpan.FromSeconds(20));
        using var response = await client.GetAsync(
            "/broadcasts/stream",
            HttpCompletionOption.ResponseHeadersRead,
            cts.Token
        );
        await using var stream = await response.Content.ReadAsStreamAsync(cts.Token);
        using var reader = new StreamReader(stream);

        // Act
        var created = await client.PostAsJsonAsync(
            "/broadcasts",
            new { title, body = "streamed", severity = "info" },
            ApiJson.Options,
            cts.Token
        );
        var id = (await created.Content.ReadFromJsonAsync<BroadcastCreated>(ApiJson.Options, cts.Token))!.Id;
        await client.PostAsync($"/broadcasts/{id}/publish", null, cts.Token);
        var lines = new List<string>();
        while (await reader.ReadLineAsync(cts.Token) is { } line)
        {
            lines.Add(line);
            if (line.StartsWith("data:", StringComparison.Ordinal))
            {
                break;
            }
        }

        // Assert
        await Assert.That(response.Content.Headers.ContentType?.MediaType).IsEqualTo("text/event-stream");
        await Assert.That(lines).Contains("event: broadcast");
        await Assert.That(lines.Last()).Contains(title);
    }

    [Test]
    public async Task Stream_Anonymous_IsRejected()
    {
        // Arrange
        var client = fixture.CreateApiClient();

        // Act
        var response = await client.GetAsync("/broadcasts/stream");

        // Assert
        await Assert.That((int)response.StatusCode).IsEqualTo(401);
    }

    private sealed record BroadcastCreated(Guid Id);
}
