import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  devIndicators: false,
  serverExternalPackages: ["@cursor/sdk", "unpdf", "mammoth"],
  outputFileTracingIncludes: {
    "/**": ["./node_modules/@cursor/sdk-linux-x64/**/*", "./node_modules/@cursor/sdk/**/*"],
  },
  experimental: {
    // Interviews, PDFs and photos can be several MB.
    serverActions: { bodySizeLimit: "25mb" },
  },
  partialPrefetching: true,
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
