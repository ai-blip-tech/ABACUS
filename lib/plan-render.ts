const projectAssetPattern = /^\/api\/projects\/[^/]+\/assets\/[^/?#]+(?:[?#].*)?$/;

export async function normalizePlanReferenceImages(
  sources: string[],
  loadProjectAsset: (source: string) => Promise<string>,
) {
  return Promise.all(sources.map((source) => {
    if (source.startsWith("data:") || !projectAssetPattern.test(source)) return source;
    return loadProjectAsset(source);
  }));
}

export type PlanRenderItem = {
  name?: string;
  width?: number;
  depth?: number;
  x?: number;
  y?: number;
  rotation?: number;
  referenceName?: string;
  mounting?: "suspended" | "direct";
};

export function ceilingFixtureInstructions(items?: PlanRenderItem[]) {
  if (!Array.isArray(items)) return "";
  const fixtures: string[] = [];
  for (const [index, item] of items.slice(0, 40).entries()) {
    if (item?.mounting !== "suspended" && item?.mounting !== "direct") continue;
    const { x, y } = item;
    const location = typeof x === "number" && x >= 0 && x <= 100 && typeof y === "number" && y >= 0 && y <= 100
      ? ` directly above the plan point ${Math.round(x)}% from the left and ${Math.round(y)}% from the top`
      : " directly above its marked position on the plan";
    const mounting = item.mounting === "suspended"
      ? "Hang the body below its ceiling canopy using a believable cable, rod or chain that matches the fixture reference."
      : "Fit its base against or into the ceiling as shown by the fixture design, with no hanging cable or rod.";
    fixtures.push(`Item ${index + 1}: anchor it to the ceiling${location}. ${mounting}`);
  }
  if (!fixtures.length) return "";
  return ["Ceiling fixtures are overhead objects. The plan symbols show their horizontal projections; keep the floor and furniture below them free of fixture supports.", ...fixtures].join("\n");
}
