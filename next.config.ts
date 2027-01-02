import type { NextConfig } from "next";
import { bulkCatalogRoots, bulkPlannerRoots, completeStaticRoots, completePlannerRoots, stagingAssetExtension, stagingAssetRoots } from "./lib/staging-factory-assets.mjs";

const nextConfig: NextConfig = {
  async rewrites() {
    const stageAssets = process.env.ROOM_DESIGN_STAGE_FACTORY_ASSETS === "1"
      ? stagingAssetRoots.map(root => ({
        source: `/${root}/:path*/:file(.*\\.(?:${stagingAssetExtension}))`,
        destination: `/staging-factory-assets/${root}/:path*/:file`,
      }))
      : [];
    const bulkAssets = process.env.ROOM_DESIGN_STAGE_FACTORY_ASSETS === "1"
      && process.env.ROOM_DESIGN_STAGE_FACTORY_BULK === "1"
      ? [
        ...bulkCatalogRoots.map(root => ({
          source: `/${root}/:path*/:file(.*\\.(?:${stagingAssetExtension}))`,
          destination: `/staging-factory-assets/${root}/:path*/:file`,
        })),
        ...bulkPlannerRoots.map(root => ({
          source: `/_next/static/room-design-planner/${root}/:path*/:file(.*\\.(?:${stagingAssetExtension}))`,
          destination: `/staging-factory-assets/planner/${root}/:path*/:file`,
        })),
      ]
      : [];
    const completeMedia = process.env.ROOM_DESIGN_STAGE_COMPLETE_MEDIA === "1"
      ? [
        ...completeStaticRoots.map(root => ({
          source: `/${root}/:path*/:file(.*\\.(?:${stagingAssetExtension}))`,
          destination: `/staging-factory-assets/${root}/:path*/:file`,
        })),
        ...completePlannerRoots.map(root => ({
          source: `/_next/static/room-design-planner/${root}/:path*/:file(.*\\.(?:${stagingAssetExtension}))`,
          destination: `/staging-factory-assets/planner/${root}/:path*/:file`,
        })),
      ]
      : [];
    const norrMaterials = process.env.ROOM_DESIGN_STAGE_NORR_MATERIALS === "1"
      ? ["cabinets/glass", "cabinets/metal", "wall-panels"].map(root => ({
        source: `/_next/static/room-design-planner/${root}/:file(.*\\.(?:jpg|webp))`,
        destination: `/staging-norr-materials/${root}/:file`,
      }))
      : [];
    return {
      beforeFiles: [
        { source: "/catalog-brand-photos/giovannetti/:path*", destination: "/giovannetti-photos/:path*" },
        ...stageAssets,
        ...bulkAssets,
        ...completeMedia,
        ...norrMaterials,
      ],
      afterFiles: [],
      fallback: [],
    };
  },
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
  webpack(config, {dev, isServer, webpack}) {
    // Production candidates build in a fresh directory on the small application host.
    if (!dev && process.env.ROOM_DESIGN_LOW_MEMORY_BUILD === "1") {
      config.parallelism = 1;
      config.cache = false;
    }
    // Webpack resolves node: before the browser exclusions in pptxgenjs.
    if (!isServer) config.plugins.push(new webpack.IgnorePlugin({
      resourceRegExp: /^node:(fs|https)$/,
      contextRegExp: /[\\/]pptxgenjs[\\/]dist$/,
    }));
    return config;
  },
  // Keep metadata in the initial HTML head, including for clients that do not execute JavaScript.
  htmlLimitedBots: /.*/,
  async headers() {
    const routes = [
      "/api/:path*", "/room-design-planner/:path*", "/in-my-room", "/in-my-room/index.html",
      "/catalog/brands/:brand/items", "/catalog/collections/:slug/items", "/favorites/specification/item",
    ];
    return routes.map(source => ({
      source,
      headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
    }));
  },
  poweredByHeader: false,
  devIndicators: false,
};

export default nextConfig;
