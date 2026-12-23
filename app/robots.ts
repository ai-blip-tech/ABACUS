import type { MetadataRoute } from "next";
import { publicOrigin } from "@/lib/public-seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        // Anonymous account and recovery pages expose noindex in the HTML.
        "/api/", "/account/", "/admin", "/favorites/specification/item", "/proposal/", "/embed/",
        "/catalog/brands/*/items", "/catalog/collections/*/items",
        "/interior-editor", "/measured-plan", "/partition-plan", "/planning-plan",
        "/planning-walls", "/planning-floor-2", "/materials-concept",
        "/technical-lighting", "/visualizations", "/tile-shape-preview",
        "/floor-layout/print", "/wall-elevations/print",
        "/room-design-planner/view", "/room-design-planner/saloni", "/room-design-planner/vankov",
        "/in-my-room/$", "/in-my-room$", "/in-my-room/index.html", "/in-my-room/order",
        "/?*project=", "/?*embeddedStage=", "/?*studioMode=", "/?*studioPreview=", "/?*auth=",
      ],
    },
    sitemap: publicOrigin + "/sitemap.xml",
  };
}
