import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  transpilePackages: ["@heygofer/ui", "@heygofer/protocol", "@knightcode/chord", "@knightcode/schema"],
  partialPrefetching: true,
  agentRules: false,
  devIndicators: false,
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
