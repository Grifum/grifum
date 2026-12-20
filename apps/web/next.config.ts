import type { NextConfig } from "next";

const isStaticExport = process.env.GRIFUM_STATIC_EXPORT === "true";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@grifum/config",
    "@grifum/crypto",
    "@grifum/sdk",
    "@grifum/ui",
  ],
  ...(isStaticExport
    ? {
        output: "export",
        trailingSlash: true,
      }
    : {}),
  images: {
    unoptimized: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js", ".jsx"],
      ".mjs": [".mts", ".mjs"],
    };
    return config;
  },
};

export default nextConfig;
