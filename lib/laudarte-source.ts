import "server-only";
import { previewLightingPrice, previewLightingPrices } from "./preview-lighting-retail.ts";
import { readFile } from "node:fs/promises";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import { laudarteCatalogEnabled, type LaudarteProduct } from "./laudarte-catalog.ts";
import { lightingFurnitureProduct } from "./lumen-center-catalog.ts";
import publicProducts from "./laudarte-products.json" with { type: "json" };

const listPriceMultiplier = 0.6 * 1.4 * 1.76;
const products = publicProducts as LaudarteProduct[];
const byId = new Map(products.map(product => [product.id, product]));
let privatePrices: Promise<Record<string, unknown>> | undefined;

function readPrices() {
  if (!privatePrices) {
    const secret = process.env.ROOM_DESIGN_LAUDARTE_PRICES;
    const file = process.env.NODE_ENV === "development" ? process.env.ROOM_DESIGN_LAUDARTE_PRICE_FILE : undefined;
    const input = secret
      ? Promise.resolve(Buffer.from(secret, "base64").toString("utf8"))
      : file ? readFile(file, "utf8") : Promise.resolve("{}");
    privatePrices = input.then(text => JSON.parse(text) as Record<string, unknown>).catch(() => {
      privatePrices = undefined;
      return {};
    });
  }
  return privatePrices;
}

function priceInRubles(cents: unknown, rate?: number) {
  return typeof cents === "number" && Number.isSafeInteger(cents) && cents > 0 && rate
    ? rublesWithCurrencyMarkup(cents, rate, listPriceMultiplier) : 0;
}

export function laudarteProduct(id: string) {
  return laudarteCatalogEnabled() ? byId.get(id) : undefined;
}

export async function laudarteRetailQuote(sku: string) {
  const [prices, { quote, stale }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return { rubles: priceInRubles(prices[sku], quote?.rublesPerEuro), effectiveDate: quote?.effectiveDate, stale };
}

export async function loadLaudarteCatalog() {
  if (!laudarteCatalogEnabled()) return [];
  const [prices, { quote }, published] = await Promise.all([readPrices(), getCabinetEuroRate(), previewLightingPrices("laudarte")]);
  return products.map(item => lightingFurnitureProduct(item, previewLightingPrice(published, item.id) ?? priceInRubles(prices[item.variants[0].sku], quote?.rublesPerEuro), "laudarte", "Laudarte"));
}

export async function loadLaudarteCatalogProduct(id: string) {
  const item = laudarteProduct(id);
  if (!item) return null;
  const [{ rubles }, published] = await Promise.all([laudarteRetailQuote(item.variants[0].sku), previewLightingPrices("laudarte")]);
  return lightingFurnitureProduct(item, previewLightingPrice(published, item.id) ?? rubles, "laudarte", "Laudarte");
}
