import type { BrowserAgent } from "@newrelic/browser-agent/loaders/browser-agent";

const licenseKey = process.env.NEXT_PUBLIC_NEW_RELIC_BROWSER_LICENSE_KEY;
const applicationID = process.env.NEXT_PUBLIC_NEW_RELIC_APPLICATION_ID;
const accountID = process.env.NEXT_PUBLIC_NEW_RELIC_ACCOUNT_ID;
const agentID = process.env.NEXT_PUBLIC_NEW_RELIC_AGENT_ID;
const trustKey = process.env.NEXT_PUBLIC_NEW_RELIC_TRUST_KEY;

let browserAgent: BrowserAgent | undefined;
let initialization: Promise<void> | undefined;
let userId: string | null = null;

export function setNewRelicUserId(value: string | null) {
  userId = value;
  browserAgent?.setUserId(value, true);
}

export function initializeNewRelicBrowser(): Promise<void> {
  if (
    typeof window === "undefined" ||
    !licenseKey ||
    !applicationID ||
    !accountID ||
    !agentID ||
    !trustKey
  ) {
    return Promise.resolve();
  }

  initialization ??=
    import("@newrelic/browser-agent/loaders/browser-agent").then(
      ({ BrowserAgent }) => {
        browserAgent = new BrowserAgent({
          info: {
            beacon:
              process.env.NEXT_PUBLIC_NEW_RELIC_BEACON || "bam.nr-data.net",
            errorBeacon:
              process.env.NEXT_PUBLIC_NEW_RELIC_ERROR_BEACON ||
              "bam.nr-data.net",
            licenseKey,
            applicationID,
          },
          loader_config: {
            accountID,
            agentID,
            trustKey,
            licenseKey,
            applicationID,
          },
          init: {
            ajax: {
              capture_payloads: "none",
            },
            distributed_tracing: {
              enabled: true,
              cors_use_newrelic_header: true,
              cors_use_tracecontext_headers: true,
              allowed_origins: [window.location.origin],
            },
            session_replay: {
              enabled: false,
            },
            user_actions: {
              enabled: false,
            },
          },
        });

        browserAgent.setUserId(userId);
      },
    );

  return initialization;
}
