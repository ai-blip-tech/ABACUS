import "server-only";
import { previewLightingPrice, previewLightingPrices } from "./preview-lighting-retail.ts";
import { readFile } from "node:fs/promises";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import { lightingFurnitureProduct } from "./lumen-center-catalog.ts";
import { unitedAlabasterCatalogEnabled, type UnitedAlabasterProduct } from "./united-alabaster-catalog.ts";
import publicProducts from "./united-alabaster-products.json" with { type: "json" };

const listPriceMultiplier = 0.7 * 1.4 * 1.76;
const products = publicProducts as UnitedAlabasterProduct[];
const byId = new Map(products.map(product => [product.id, product]));
let priceFile: Promise<Record<string, unknown>> | undefined;

export function unitedAlabasterProduct(id: string) {
  return unitedAlabasterCatalogEnabled() ? byId.get(id) : undefined;
}

export function unitedAlabasterHasDesignWorks(href: string) {
  return unitedAlabasterCatalogEnabled() && products.some(product => product.designerProfile === href);
}

function readPrices(): Promise<Record<string, unknown>> {
  if (!unitedAlabasterCatalogEnabled()) return Promise.resolve({});
  const secret = process.env.ROOM_DESIGN_UNITED_ALABASTER_PRICES;
  const previewFile = process.env.NODE_ENV === "development" ? process.env.ROOM_DESIGN_UNITED_ALABASTER_PRICE_FILE : undefined;
  const input = () => secret
    ? Promise.resolve(Buffer.from(secret, "base64").toString("utf8"))
    : previewFile ? readFile(previewFile, "utf8") : Promise.resolve("{}");
  return priceFile ??= input().then(text => {
    const data: unknown = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
  }).catch(() => {
    priceFile = undefined;
    return {};
  });
}

function priceInRubles(cents: unknown, rate?: number) {
  return typeof cents === "number" && Number.isSafeInteger(cents) && cents > 0 && rate
    ? rublesWithCurrencyMarkup(cents, rate, listPriceMultiplier) : 0;
}

export async function unitedAlabasterRetailQuote(sku: string) {
  const [prices, { quote, stale }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return { rubles: priceInRubles(prices[sku], quote?.rublesPerEuro), effectiveDate: quote?.effectiveDate, stale };
}

export async function loadUnitedAlabasterCatalog() {
  if (!unitedAlabasterCatalogEnabled()) return [];
  const [prices, { quote }, published] = await Promise.all([readPrices(), getCabinetEuroRate(), previewLightingPrices("united-alabaster")]);
  return products.map(item => lightingFurnitureProduct(item, previewLightingPrice(published, item.id) ?? priceInRubles(prices[item.variants[0].sku], quote?.rublesPerEuro), "united-alabaster", "United Alabaster"));
}

export async function loadUnitedAlabasterCatalogProduct(id: string) {
  const item = unitedAlabasterProduct(id);
  if (!item) return null;
  const [{ rubles }, published] = await Promise.all([unitedAlabasterRetailQuote(item.variants[0].sku), previewLightingPrices("united-alabaster")]);
  return lightingFurnitureProduct(item, previewLightingPrice(published, item.id) ?? rubles, "united-alabaster", "United Alabaster");
}
