import "server-only";
import { readFile } from "node:fs/promises";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { naturedesignListPriceMultiplier, rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import type { FurnitureCatalogProduct } from "./furniture-catalog.ts";
import { giovannettiCatalogEnabled } from "./giovannetti-catalog.ts";
import publicProducts from "./giovannetti-products.json" with { type: "json" };

type GiovannettiVariant = {
  id: string;
  size: string;
  finish: string;
  dimensions: [number | null, number | null, number | null];
  specs: FurnitureCatalogProduct["parameters"];
};

type GiovannettiProduct = {
  id: string;
  name: string;
  type: string;
  catalogType: string;
  collection: string;
  url: string;
  description: string;
  editorialDescription: string[];
  descriptionSources?: Array<{ label: string; href: string }>;
  image: string;
  mainPhotos: string[];
  photos: string[];
  variants: GiovannettiVariant[];
};

const products = publicProducts as GiovannettiProduct[];
const byId = new Map(products.map(product => [product.id, product]));
let prices: Promise<Record<string, unknown>> | undefined;

function readPrices(): Promise<Record<string, unknown>> {
  const secret = process.env.ROOM_DESIGN_GIOVANNETTI_PRICES;
  const path = process.env.NODE_ENV === "development" ? process.env.ROOM_DESIGN_GIOVANNETTI_PRICE_FILE : undefined;
  const input = () => secret
    ? Promise.resolve(Buffer.from(secret, "base64").toString("utf8"))
    : path ? readFile(path, "utf8") : Promise.resolve("{}");
  return prices ??= input().then(text => {
    const data: unknown = JSON.parse(text);
    return data && typeof data === "object" && !Array.isArray(data) ? data as Record<string, unknown> : {};
  }).catch(() => {
    prices = undefined;
    return {};
  });
}

function furnitureProduct(item: GiovannettiProduct, variant: GiovannettiVariant, cents: unknown, rate?: number): FurnitureCatalogProduct {
  const [widthMm, depthMm, heightMm] = variant.dimensions;
  const price = typeof cents === "number" && Number.isSafeInteger(cents) && cents > 0 && rate
    ? rublesWithCurrencyMarkup(cents, rate, naturedesignListPriceMultiplier) : 0;
  return {
    id: `giovannetti:${item.id}`,
    source: "giovannetti",
    sourceId: item.id,
    brand: "Giovannetti Collezioni",
    collection: item.collection,
    name: item.name,
    article: "",
    image: item.image,
    images: item.mainPhotos,
    url: item.url,
    price,
    oldPrice: 0,
    available: false,
    category: item.type,
    subtype: item.type,
    catalogType: item.catalogType,
    color: "",
    material: variant.finish,
    widthMm,
    depthMm,
    heightMm,
    description: item.description,
    parameters: variant.specs,
  };
}

export async function loadGiovannettiCatalog() {
  if (!giovannettiCatalogEnabled()) return [];
  const [list, { quote }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return products.map(item => {
    const variant = item.variants[0];
    return furnitureProduct(item, variant, list[`${item.id}/${variant.id}`], quote?.rublesPerEuro);
  });
}

export async function loadGiovannettiSelection(id: string, variantId?: string) {
  if (!giovannettiCatalogEnabled()) return null;
  const item = byId.get(id);
  const variant = variantId === undefined ? item?.variants[0] : item?.variants.find(option => option.id === variantId);
  if (!item || !variant) return null;

  const [list, { quote, stale }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  const product = furnitureProduct(item, variant, list[`${id}/${variant.id}`], quote?.rublesPerEuro);
  return { item, variant, product, effectiveDate: quote?.effectiveDate, stale };
}
