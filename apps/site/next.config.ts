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
  headers: async () => [{ source: "/logos/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] }],
  experimental: { agentUpgrade: false },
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
