import "server-only";
import data from "./lighting-collections.json" with { type: "json" };
import { lightingFurnitureProduct, type LumenProduct } from "./lumen-center-catalog.ts";

import { lightingLabels as labels, isLightingBrand } from "./lighting-brands.ts";
export { isLightingBrand } from "./lighting-brands.ts";

const models = new Map<string, LumenProduct>();
const listings = Object.entries(data).flatMap(([source, items]) => {
  if (!isLightingBrand(source)) return [];
  return (items as LumenProduct[]).map(item => {
    models.set(source + ":" + item.id, item);
    const product = lightingFurnitureProduct(item, 0, source, labels[source]);
    return { ...product, ...(source === "vibia" ? { variantCodes: item.variants.map(v => v.sku) } : {}), images: [item.image], color: "" };
  });
});

export function lightingModel(source: string, id: string) {
  return models.get(source + ":" + id);
}

export async function loadLightingBrand(source?: string) {
  return source ? listings.filter(item => item.source === source) : listings;
}

export async function lightingCard(source: string, id: string, sku?: string | null) {
  const item = lightingModel(source, id);
  const base = listings.find(product => product.source === source && product.sourceId === id);
  if (!item || !base) return null;
  const variant = sku ? item.variants.find(option => option.sku === sku) : item.variants[0];
  if (!variant) return null;
  const image = variant.image || base.image;
  return { ...base, ...lightingDimensions(variant), url: variant.official ?? base.url, article: variant.article ?? variant.sku, image, images: [image], parameters: variant.specs };
}

export function lightingDimensions(selection: LumenProduct["variants"][number]) {
  const dims = selection.dimensionsMm;
  return { widthMm: dims?.width ?? null, depthMm: dims?.depth ?? null, heightMm: dims?.height ?? null };
}
