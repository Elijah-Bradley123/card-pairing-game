import type { NextConfig } from "next";

// Dynamically set basePath/assetPrefix for GitHub Pages via env var
const repoBasePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
const basePath = repoBasePath && repoBasePath !== "/" ? repoBasePath : "";
const assetPrefix = basePath ? `${basePath}/` : "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizePackageImports: ["ethers"],
  },
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  ...(basePath ? { basePath } : {}),
  ...(assetPrefix ? { assetPrefix } : {}),
};

export default nextConfig;


