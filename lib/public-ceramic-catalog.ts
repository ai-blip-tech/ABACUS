import { cache } from "react";
import { matchesCatalogType } from "./catalog-filter";
import { isCeramicBrand } from "./ceramic-brands";
import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { floorTileFromProduct } from "./floor-tile-product";
import { publicBrandSlug } from "./public-catalog";
import { findSurfaceProduct, loadSurfaceCatalog } from "./surface-catalog";

function isPublicCeramic(product: FurnitureCatalogProduct) {
  return isCeramicBrand(publicBrandSlug(product.brand)) && matchesCatalogType(product, "porcelain", product._trail || "");
}

export const loadPublicCeramicCatalog = cache(async () => (await loadSurfaceCatalog()).filter(isPublicCeramic));

export const loadCeramicBrandCatalog = cache(async (slug: string) =>
  (await loadPublicCeramicCatalog()).filter(product => publicBrandSlug(product.brand) === slug)
);

export const findPublicCeramicProduct = cache(async (id: string) => {
  const product = await findSurfaceProduct(id).catch(() => undefined);
  return product && isPublicCeramic(product) ? product : undefined;
});

export function ceramicProductDetails(product: FurnitureCatalogProduct) {
  const parameter = (name: string) => product.parameters.find(field => field.name === name)?.value;
  let tile;
  try { tile = floorTileFromProduct(product); } catch { /* Partial dimensions stay available as feed text. */ }
  const dimensions = tile
    ? `${tile.widthMm} × ${tile.heightMm}${tile.thicknessMm ? ` × ${tile.thicknessMm}` : ""} мм`
    : parameter("Размер плитки") ?? parameter("Размер") ?? "";
  const advertised = Number(parameter("Розничная цена за кв м в рублях")?.replace(/\s/g, "").replace(",", "."));
  const price = Number.isFinite(advertised) && advertised > 0 ? advertised : tile?.price ?? 0;
  const priceLabel = price > 0 ? `${price.toLocaleString("ru-RU")} ₽/м²` : "Цена по запросу";
  return { dimensions, price, priceLabel, finish: parameter("Тип поверхности") ?? "", parameter };
}
