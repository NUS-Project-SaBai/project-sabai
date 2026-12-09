import { execSync } from "node:child_process";
import type { NextConfig } from "next";

function git(command: string): string | undefined {
  try {
    return execSync(`git ${command}`, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return undefined;
  }
}

function resolveAppGitInfo() {
  const fullSha =
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    git("rev-parse HEAD");
  const shortSha =
    fullSha?.slice(0, 7) || git("rev-parse --short HEAD") || "unknown";

  // Prefer an exact tag (release deploy), then nearest describe, then branch/ref.
  const exactTag = git("describe --tags --exact-match");
  const describe = git("describe --tags --always");
  const ref =
    exactTag ||
    process.env.VERCEL_GIT_COMMIT_REF ||
    process.env.GITHUB_REF_NAME ||
    git("rev-parse --abbrev-ref HEAD") ||
    "unknown";

  const version = exactTag || describe || shortSha;

  return {
    NEXT_PUBLIC_APP_VERSION: version,
    NEXT_PUBLIC_APP_GIT_SHA: shortSha,
    NEXT_PUBLIC_APP_GIT_REF: ref,
  };
}

const gitInfo = resolveAppGitInfo();

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: true,
  env: gitInfo,
  serverExternalPackages: ["newrelic"],
  // The referral PDF reads its fonts from disk at render time, which file
  // tracing cannot see, so ship them with that function explicitly.
  outputFileTracingIncludes: {
    "/api/referrals/[id]/pdf": ["./src/server/pdf/fonts/*.ttf"],
  },
  experimental: {
    optimizePackageImports: ["react-icons"],
  },
  async redirects() {
    // Site has moved — send every request to the canonical homepage.
    // Paths differ on the new host, so do not preserve the request path.
    return [
      {
        source: "/:path*",
        destination: "https://projectsabai.app",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
