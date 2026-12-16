import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  transpilePackages: ["@heygofer/ui", "@heygofer/protocol", "@knightcode/chord", "@knightcode/schema"],
  partialPrefetching: true,
  agentRules: false,
  devIndicators: false,
  redirects: async () => [
    { source: "/vs", destination: "/compare", permanent: true },
    { source: "/alternatives", destination: "/compare", permanent: true },
  ],
  skipTrailingSlashRedirect: true,
  rewrites: async () => [
    { source: "/ingest/static/:path*", destination: "https://us-assets.i.posthog.com/static/:path*" },
    { source: "/ingest/:path*", destination: "https://us.i.posthog.com/:path*" },
  ],
  headers: async () => [{ source: "/logos/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }],
  experimental: { agentUpgrade: false, inlineCss: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
