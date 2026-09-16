import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["maplibre-gl"],
  experimental: {},
  devIndicators: false,
};

export default nextConfig;
