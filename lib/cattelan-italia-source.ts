import "server-only";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import { cattelanEnabled, cattelanName, cattelanSlug } from "./cattelan-italia.ts";
import type { FurnitureCatalogProduct } from "./furniture-catalog.ts";
import data from "./cattelan-italia-products.json" with { type: "json" };

type Option = {
  id: string;
  article: string;
  size: string;
  dimensions: (number | null)[];
  finish: string;
  unit?: string;
};
type Item = {
  id: string;
  name: string;
  label: string;
  type: string;
  subtype: string;
  collection: string;
  official: string;
  main: string[];
  photos: string[];
  description: string;
  designer?: string;
  technical?: string;
  options: Option[];
};
type PriceList = Record<string, Record<string, number>>;
const catalog: Item[] = data.products;
const indexed = new Map(catalog.map(item => [item.id, item]));
const multiplier = 0.60 * 1.4 * 1.76;
let prices: Promise<PriceList> | undefined;

function readPrices(): Promise<PriceList> {
  const secret = process.env.ROOM_DESIGN_CATTELAN_PRICES;
  const file = process.env.ROOM_DESIGN_CATTELAN_PRICE_FILE;
  return prices ??= Promise.resolve().then(async () => {
    const raw = secret ? gunzipSync(Buffer.from(secret, "base64")).toString("utf8") : file ? await readFile(file, "utf8") : "{}";
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as PriceList : {};
  }).catch(() => { prices = undefined; return {}; });
}

function pricedVariants(item: Item, prices: PriceList) {
  return item.options.filter(option => {
    const amount = prices[item.id]?.[option.id];
    return Number.isSafeInteger(amount) && amount > 0;
  });
}

function makeProduct(item: Item, variant: Option, variants: Option[], cents: number, rate: number): FurnitureCatalogProduct {
  const [widthMm, depthMm, heightMm] = variant.dimensions;
  return {
    id: `${cattelanSlug}:${item.id}`, source: cattelanSlug, sourceId: item.id, brandId: cattelanSlug,
    brand: cattelanName, collection: item.collection, name: item.name, article: variant.article,
    variantCodes: [...new Set(variants.map(option => option.article).filter(Boolean))],
    catalogType: item.type, category: item.label, subtype: item.subtype || item.label,
    widthMm: widthMm ?? null, depthMm: depthMm ?? null, heightMm: heightMm ?? null,
    url: item.official, image: item.main[0], images: item.main, description: item.description,
    price: rublesWithCurrencyMarkup(cents, rate, multiplier), oldPrice: 0, available: false,
    priceUnit: variant.unit === "module" ? "модуль" : undefined,
    material: variant.finish, color: "",
    parameters: [
      { name: "Размер или комплект", value: variant.size },
      { name: "Исполнение", value: variant.finish },
      { name: "Дизайнер", value: item.designer ?? "" },
    ].filter(({ value }) => value),
  };
}

async function catalogInputs() {
  const [priceList, { quote, stale }] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return { priceList, rate: quote?.rublesPerEuro ?? 0, stale, effectiveDate: quote?.effectiveDate };
}

export async function loadCattelanCatalog() {
  if (!cattelanEnabled()) return [];
  const { priceList, rate } = await catalogInputs();
  if (!rate) return [];
  return catalog.flatMap(item => {
    const variants = pricedVariants(item, priceList);
    const variant = variants[0];
    return variant ? [makeProduct(item, variant, variants, priceList[item.id][variant.id], rate)] : [];
  });
}

export async function loadCattelanSelection(id: string, variantId?: string) {
  const item = cattelanEnabled() ? indexed.get(id) : undefined;
  if (!item) return null;
  const { priceList, rate, stale, effectiveDate } = await catalogInputs();
  const variants = pricedVariants(item, priceList);
  const variant = variantId ? variants.find(option => option.id === variantId) : variants[0];
  if (!variant || !rate) return null;
  const product = makeProduct(item, variant, variants, priceList[item.id][variant.id], rate);
  return { item, variant: { ...variant, specs: product.parameters }, variants, product, stale, effectiveDate };
}
