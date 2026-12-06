import newrelic from "newrelic";

export function traceExternalCall<T>(name: string, operation: () => T): T {
  return newrelic.startSegment(`External/${name}`, true, operation);
}
