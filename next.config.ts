import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return ["/catalog/brands/norr-carpets", "/catalog/brands/nor-carpets"].map(source => ({
      source, destination: "/catalog/brands/bm-home", permanent: true,
    }));
  },
  poweredByHeader: false,
  devIndicators: false,
};

export default nextConfig;
