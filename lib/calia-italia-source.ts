import "server-only";

import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import { caliaItaliaCatalogEnabled, caliaItaliaPublished, caliaItaliaSlug } from "./calia-italia.ts";
import type { FurnitureCatalogProduct } from "./furniture-catalog.ts";
import publicProducts from "./calia-italia-products.json" with { type: "json" };

type CaliaVariant = {
  id: string;
  article: string;
  dimensions: readonly (number | null)[];
  size: string;
  finish: string;
  specs: FurnitureCatalogProduct["parameters"];
};

type CaliaProduct = {
  id: string;
  name: string;
  type: string;
  catalogType: string;
  collection: string;
  url: string;
  description: string;
  image: string;
  mainPhotos: string[];
  photos: string[];
  technical: string[];
  variants: CaliaVariant[];
  designers: { slug: string; role: string }[];
  hasModel3D: boolean;
};

const products: CaliaProduct[] = publicProducts;
const productsById = new Map(products.map(item => [item.id, item]));
export const caliaItaliaListPriceMultiplier = 0.55 * 1.4 * 2;

export function caliaItaliaRetailQuote(cents: unknown, rate: number | undefined) {
  if (typeof cents !== "number" || !Number.isSafeInteger(cents) || cents <= 0) {
    return { price: null, priceInCents: null };
  }
  return {
    price: rate ? rublesWithCurrencyMarkup(cents, rate, caliaItaliaListPriceMultiplier) : null,
    priceInCents: Math.round(cents * caliaItaliaListPriceMultiplier),
  };
}

export function caliaItaliaProduct(id: string) {
  return caliaItaliaCatalogEnabled() ? productsById.get(id) : undefined;
}

function parsePrices(text: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(text);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
}

let productionPrices: Record<string, unknown> | undefined;

async function readPrices() {
  if (caliaItaliaPublished()) {
    if (productionPrices) return productionPrices;
    try {
      const packed = process.env.ROOM_DESIGN_CALIA_ITALIA_PRICES ?? "";
      return productionPrices = parsePrices(gunzipSync(Buffer.from(packed, "base64")).toString("utf8"));
    } catch {
      return {};
    }
  }
  const file = process.env.ROOM_DESIGN_CALIA_ITALIA_PRICE_FILE;
  return file ? readFile(file, "utf8").then(parsePrices).catch(() => ({})) : {};
}

function furnitureProduct(item: CaliaProduct, variant: CaliaVariant, cents: unknown, rate: number | undefined): FurnitureCatalogProduct {
  const [widthMm, depthMm, heightMm] = variant.dimensions;
  return {
    id: `${caliaItaliaSlug}:${item.id}`, source: caliaItaliaSlug, sourceId: item.id, brand: "Calia Italia",
    name: item.name, article: variant.article, variantCodes: [...new Set(item.variants.map(option => option.article).filter(Boolean))], image: item.image, images: item.mainPhotos, url: item.url,
    price: typeof cents === "number" && Number.isSafeInteger(cents) && cents > 0 && rate
      ? rublesWithCurrencyMarkup(cents, rate, caliaItaliaListPriceMultiplier) : 0,
    oldPrice: 0, available: false, category: item.type, subtype: item.type, catalogType: item.catalogType,
    collection: item.collection, color: "", material: variant.finish, widthMm, depthMm, heightMm,
    description: item.description, parameters: variant.specs, hasModel3D: item.hasModel3D,
  };
}

export async function loadCaliaItaliaCatalog() {
  if (!caliaItaliaCatalogEnabled()) return [];
  const [prices, { quote }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return products.map(item => furnitureProduct(item, item.variants[0], prices[`${item.id}/${item.variants[0].id}`], quote?.rublesPerEuro));
}

export async function loadCaliaItaliaSelection(id: string, variantId?: string) {
  const item = caliaItaliaProduct(id);
  const variant = variantId === undefined ? item?.variants[0] : item?.variants.find(option => option.id === variantId);
  if (!item || !variant) return null;
  const [prices, rate] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  const { quote, stale } = rate;
  const cents = prices[`${id}/${variant.id}`];
  return { item, variant, product: furnitureProduct(item, variant, cents, quote?.rublesPerEuro),
    priceInCents: caliaItaliaRetailQuote(cents, undefined).priceInCents,
    effectiveDate: quote?.effectiveDate, stale, rate };
}
