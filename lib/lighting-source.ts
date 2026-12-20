import { copenhagenPriceLookup, priceCopenhagenCards } from "./copenhagen-prices.ts";
import block from "./lighting-block-models.json" with { type: "json" };
import "server-only";
import data from "./lighting-collections.json" with { type: "json" };
import { lightingFurnitureProduct, type LumenProduct } from "./lumen-center-catalog.ts";

import { lightingLabels as labels, isLightingBrand } from "./lighting-brands.ts";
export { isLightingBrand } from "./lighting-brands.ts";

const previousCards = new Map<string, { id: string; sku: string }>();

export function previousLightingCard(source: string, id: string) {
  return previousCards.get(source + ":" + id);
}

const models = new Map<string, LumenProduct>();
const listings = Object.entries({ ...data, ...block }).flatMap(([source, items]) => {
  if (!isLightingBrand(source)) return [];
  return (items as LumenProduct[]).map(item => {
    models.set(source + ":" + item.id, item);
    for (const variant of item.variants) {
      if (!variant.legacyId) continue;
      const key = source + ":" + variant.legacyId;
      if (!previousCards.has(key)) previousCards.set(key, { id: item.id, sku: variant.sku });
    }
    const product = lightingFurnitureProduct(item, 0, source, labels[source]);
    return { ...product, ...(source === "vibia" ? { variantCodes: item.variants.map(v => v.sku) } : Object.hasOwn(block, source) && item.variants.length > 1 ? { variantCodes: [...new Set(item.variants.flatMap(v => v.legacyId ? [v.sku, v.finish] : [v.article || ""]).filter(Boolean))] } : {}), images: [item.image], color: "" };
  });
});

export function lightingModel(source: string, id: string) {
  return models.get(source + ":" + id);
}

export async function loadLightingBrand(source?: string) {
  return priceCopenhagenCards(source ? listings.filter(item => item.source === source) : listings);
}

export async function lightingCard(source: string, id: string, sku?: string | null) {
  const previous = previousLightingCard(source, id);
  if (previous) {
    id = previous.id;
    sku ||= previous.sku;
  }
  const item = lightingModel(source, id);
  const base = listings.find(product => product.source === source && product.sourceId === id);
  if (!item || !base) return null;
  const variant = sku ? item.variants.find(option => option.sku === sku) : item.variants[0];
  if (!variant) return null;
  const image = variant.image || base.image;
  const price = source === "101-copenhagen" ? (await copenhagenPriceLookup())(variant.sku) : base.price;
  return { ...base, price, ...lightingDimensions(variant), url: variant.official ?? base.url, article: variant.article ?? variant.sku, image, images: [image], parameters: variant.specs };
}

export function lightingDimensions(selection: LumenProduct["variants"][number]) {
  const dims = selection.dimensionsMm;
  return { widthMm: dims?.width ?? null, depthMm: dims?.depth ?? null, heightMm: dims?.height ?? null };
}
