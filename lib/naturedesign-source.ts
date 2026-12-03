import "server-only";
import { readFile } from "node:fs/promises";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import type { FurnitureCatalogProduct } from "./furniture-catalog.ts";
import { naturedesignCatalogEnabled } from "./naturedesign.ts";
import publicProducts from "./naturedesign-products.json" with { type: "json" };

type NaturedesignVariant = {
  id: string;
  dimensions: [number | null, number | null, number | null];
  size: string;
  finish: string;
  specs: FurnitureCatalogProduct["parameters"];
  image?: string;
};

type NaturedesignProduct = {
  id: string;
  name: string;
  type: string;
  catalogType?: string;
  collection: string;
  url: string;
  description: string;
  editorialDescription?: string;
  image: string;
  mainPhotos: string[];
  photos: string[];
  technical: string;
  variants: NaturedesignVariant[];
  designer?: string;
  credit?: string;
  note?: string;
  dimensionLabel?: string;
};

const listPriceMultiplier = 0.55 * 1.4 * 1.76;
const products = publicProducts as NaturedesignProduct[];
const byId = new Map(products.map(product => [product.id, product]));
let priceFile: Promise<Record<string, unknown>> | undefined;

export function naturedesignProduct(id: string) {
  return naturedesignCatalogEnabled() ? byId.get(id) : undefined;
}

function readPrices(): Promise<Record<string, unknown>> {
  if (!naturedesignCatalogEnabled()) return Promise.resolve({});
  const secret = process.env.ROOM_DESIGN_NATUREDESIGN_PRICES;
  const path = process.env.NODE_ENV === "development" ? process.env.ROOM_DESIGN_NATUREDESIGN_PRICE_FILE : undefined;
  const input = () => secret
    ? Promise.resolve(Buffer.from(secret, "base64").toString("utf8"))
    : path ? readFile(path, "utf8") : Promise.resolve("{}");
  return priceFile ??= input().then(text => {
    const data: unknown = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
  }).catch(() => {
    priceFile = undefined;
    return {};
  });
}

function priceInRubles(cents: unknown, rate: number | undefined) {
  return typeof cents === "number" && Number.isSafeInteger(cents) && cents > 0 && rate
    ? rublesWithCurrencyMarkup(cents, rate, listPriceMultiplier) : 0;
}

function furnitureProduct(item: NaturedesignProduct, variant: NaturedesignVariant, price: number): FurnitureCatalogProduct {
  const [widthMm, depthMm, heightMm] = variant.dimensions;
  const image = variant.image ?? item.image;
  const parameters = [...variant.specs];
  if (item.designer) {
    parameters.push({ name: "Профиль дизайнера", value: `/catalog/brands/naturedesign/designers/${item.designer}` });
  }
  return {
    id: `naturedesign:${item.id}`, source: "naturedesign", sourceId: item.id, brand: "Naturedesign",
    collection: item.collection, name: item.name, article: "", image,
    images: [...new Set([image, item.image, ...item.mainPhotos])], url: item.url,
    price, oldPrice: 0, available: false, category: item.type, subtype: item.type, catalogType: item.catalogType,
    color: "", material: variant.finish, widthMm, depthMm, heightMm, description: item.description, parameters,
  };
}

export async function loadNaturedesignCatalog() {
  if (!naturedesignCatalogEnabled()) return [];
  const [prices, { quote }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return products.map(item => {
    const variant = item.variants[0];
    return furnitureProduct(item, variant, priceInRubles(prices[`${item.id}/${variant.id}`], quote?.rublesPerEuro));
  });
}

export async function loadNaturedesignSelection(id: string, variantId?: string) {
  const item = naturedesignProduct(id);
  const variant = variantId === undefined ? item?.variants[0] : item?.variants.find(option => option.id === variantId);
  if (!item || !variant) return null;
  const [prices, { quote, stale }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  const price = priceInRubles(prices[`${id}/${variant.id}`], quote?.rublesPerEuro);
  return { item, variant, product: furnitureProduct(item, variant, price), effectiveDate: quote?.effectiveDate, stale };
}
