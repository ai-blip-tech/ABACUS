import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return ["/catalog/brands/norr-carpets", "/catalog/brands/nor-carpets"].map(source => ({
      source, destination: "/catalog/brands/bm-home", permanent: true,
    }));
  },
  // Keep compilation isolated even with the custom browser plugin below.
  experimental: {
    webpackBuildWorker: true,
    webpackMemoryOptimizations: true,
    cpus: 1,
  },
  turbopack: {},
  webpack(config, {isServer, webpack}) {
    // Webpack resolves node: before the browser exclusions in pptxgenjs.
    if (!isServer) config.plugins.push(new webpack.IgnorePlugin({
      resourceRegExp: /^node:(fs|https)$/,
      contextRegExp: /[\\/]pptxgenjs[\\/]dist$/,
    }));
    return config;
  },
  poweredByHeader: false,
  devIndicators: false,
};

export default nextConfig;
