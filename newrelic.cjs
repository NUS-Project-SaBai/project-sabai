const licenseKey = process.env.NEW_RELIC_LICENSE_KEY;

exports.config = {
  agent_enabled: Boolean(licenseKey),
  app_name: process.env.NEW_RELIC_APP_NAME || "project-sabai",
  license_key: licenseKey || "",
  distributed_tracing: {
    enabled: true,
  },
  opentelemetry: {
    enabled: true,
  },
  instrumentation: {
    http: {
      enabled: false,
    },
    next: {
      enabled: false,
    },
    undici: {
      enabled: false,
    },
  },
};
