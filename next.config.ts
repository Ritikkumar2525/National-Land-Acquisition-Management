import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  devIndicators: false,
  outputFileTracingExcludes: {
    "*": [
      "./data/**",
      "./.nlams-storage/**",
      "./ai-service/**",
      "./seed-assets/**",
      "./scripts/**",
    ],
  },
};

export default nextConfig;
