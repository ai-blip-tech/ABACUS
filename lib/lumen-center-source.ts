import "server-only";
import { previewLightingPrice, previewLightingPrices } from "./preview-lighting-retail.ts";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import { lumenFurnitureProduct, lumenCatalogEnabled, type LumenProduct } from "./lumen-center-catalog.ts";
import { lumenDesignerForProduct } from "./lumen-center-designers.ts";
import publicProducts from "./lumen-center-products.ts";

const listPriceMultiplier = 0.6 * 1.4 * 1.76;
const products = publicProducts as LumenProduct[];
const byId = new Map(products.map(product => [product.id, product]));
const priceData = process.env.ROOM_DESIGN_LUMEN_CENTER_PRICES;
const prices: Record<string, unknown> = priceData ? JSON.parse(Buffer.from(priceData, "base64").toString("utf8")) : {};

function listingRubles(sku: string, rublesPerEuro: number | undefined) {
  const cents = prices[sku];
  if (typeof cents !== "number" || !Number.isSafeInteger(cents) || cents <= 0 || !rublesPerEuro) return 0;
  return rublesWithCurrencyMarkup(cents, rublesPerEuro, listPriceMultiplier);
}

export function lumenProduct(id: string) {
  return lumenCatalogEnabled() ? byId.get(id) : undefined;
}

export function lumenProductsByDesigner(slug: string) {
  if (!lumenCatalogEnabled()) return [];
  return products.filter(product => lumenDesignerForProduct(product.id) === slug);
}

export async function lumenRetailQuote(sku: string) {
  const { quote, stale } = await getCabinetEuroRate();
  return {
    rubles: listingRubles(sku, quote?.rublesPerEuro),
    effectiveDate: quote?.effectiveDate,
    stale,
  };
}

export async function loadLumenCenterCatalog() {
  if (!lumenCatalogEnabled()) return [];
  const [{ quote }, published] = await Promise.all([getCabinetEuroRate(), previewLightingPrices("lumen-center")]);
  return products.map(product => lumenFurnitureProduct(product,
    previewLightingPrice(published, product.id) ?? listingRubles(product.variants[0].sku, quote?.rublesPerEuro)));
}
