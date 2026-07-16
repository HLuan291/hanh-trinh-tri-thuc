import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  basePath: "/hanh-trinh-tri-thuc",
  assetPrefix: "/hanh-trinh-tri-thuc/",
  trailingSlash: true,
  images: { unoptimized: true },
};

export default nextConfig;
