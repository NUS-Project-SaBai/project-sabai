import newrelic from "newrelic";

function tracePendingQuery<T extends object>(query: T): T {
  return new Proxy(query, {
    get(target, property) {
      const value = Reflect.get(target, property, target);

      if (property === "then" && typeof value === "function") {
        return (onFulfilled: unknown, onRejected: unknown) =>
          newrelic.startSegment("Datastore/postgres-js/query", true, () =>
            Reflect.apply(value, target, [onFulfilled, onRejected]),
          );
      }

      if (typeof value === "function") {
        return (...args: unknown[]) =>
          tracePendingQuery(Reflect.apply(value, target, args));
      }

      return value;
    },
  });
}

export function instrumentPostgresJsClient<T extends object>(client: T): T {
  return new Proxy(client, {
    get(target, property) {
      const value = Reflect.get(target, property, target);

      if (typeof value !== "function") {
        return value;
      }

      if (property === "unsafe") {
        return (...args: unknown[]) =>
          tracePendingQuery(Reflect.apply(value, target, args));
      }

      if (property === "begin" || property === "savepoint") {
        return (...args: unknown[]) => {
          const tracedArgs = args.map((arg) =>
            typeof arg === "function"
              ? (transactionClient: object) =>
                  Reflect.apply(arg, undefined, [
                    instrumentPostgresJsClient(transactionClient),
                  ])
              : arg,
          );

          return newrelic.startSegment(
            `Datastore/postgres-js/${String(property)}`,
            true,
            () => Reflect.apply(value, target, tracedArgs),
          );
        };
      }

      return value;
    },
  });
}
