import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["pg", "qrcode"],
  images: {
    remotePatterns: [],
  },
};

export default nextConfig;
