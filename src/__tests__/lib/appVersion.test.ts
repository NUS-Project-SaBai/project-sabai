import { afterEach, describe, expect, it, vi } from "vitest";

describe("appVersion", () => {
  afterEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it("returns the injected version label", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "v1.0.0-2-gc588064");
    vi.stubEnv("NEXT_PUBLIC_APP_GIT_SHA", "c588064");
    vi.stubEnv("NEXT_PUBLIC_APP_GIT_REF", "main");

    const { getAppVersionLabel, getAppVersionTitle } =
      await import("@/lib/appVersion");

    expect(getAppVersionLabel()).toBe("v1.0.0-2-gc588064");
    expect(getAppVersionTitle()).toBe("main · c588064");
  });

  it("falls back when build metadata is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_VERSION", "");
    vi.stubEnv("NEXT_PUBLIC_APP_GIT_SHA", "");
    vi.stubEnv("NEXT_PUBLIC_APP_GIT_REF", "");

    const { getAppVersionLabel, getAppVersionTitle } =
      await import("@/lib/appVersion");

    expect(getAppVersionLabel()).toBe("dev");
    expect(getAppVersionTitle()).toBe("dev");
  });
});
