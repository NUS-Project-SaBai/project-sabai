import { instrumentPostgresJsClient } from "@/db/newRelicTracing";

const startSegment = vi.hoisted(() =>
  vi.fn((_name: string, _record: boolean, handler: () => unknown) => handler()),
);

vi.mock("newrelic", () => ({
  default: { startSegment },
}));

describe("instrumentPostgresJsClient", () => {
  it("traces query execution and queries inside transactions", async () => {
    const transactionClient = {
      unsafe: vi.fn((query: string) =>
        Promise.resolve(
          query === "select 2" ? "transaction result" : "unexpected",
        ),
      ),
    };
    const client = {
      unsafe: vi.fn((query: string) =>
        Promise.resolve(query === "select 1" ? "query result" : "unexpected"),
      ),
      begin: vi.fn(
        async (
          callback: (client: typeof transactionClient) => Promise<string>,
        ) => callback(transactionClient),
      ),
    };

    const tracedClient = instrumentPostgresJsClient(client);

    await expect(tracedClient.unsafe("select 1")).resolves.toBe("query result");
    await expect(
      tracedClient.begin(async (tx) => tx.unsafe("select 2")),
    ).resolves.toBe("transaction result");

    expect(client.unsafe).toHaveBeenCalledWith("select 1");
    expect(transactionClient.unsafe).toHaveBeenCalledWith("select 2");
    expect(startSegment.mock.calls.map(([name]) => name)).toEqual([
      "Datastore/postgres-js/query",
      "Datastore/postgres-js/begin",
      "Datastore/postgres-js/query",
    ]);
  });
});
