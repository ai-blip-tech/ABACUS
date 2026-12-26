import "server-only";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import type { FurnitureCatalogProduct } from "./furniture-catalog.ts";
import { wendelboEnabled, wendelboPreview, wendelboPriceNotice } from "./wendelbo.ts";
import catalog from "./wendelbo-products.json" with { type: "json" };

type Item = typeof catalog.products[number];
type Option = Item["options"][number] & { dimensionsSource?: string; image?: string };
type Prices = Record<string, Record<string, unknown>>;
type Rate = Awaited<ReturnType<typeof getCabinetEuroRate>>;
const multiplier = 0.60 * 1.4 * 1.76;
const byId = new Map(catalog.products.map(item => [item.id, item]));
const upholstery: Readonly<Record<string, ReadonlyArray<{ name: string; maker: string; limited: boolean }>>> = catalog.upholstery;
let prices: Promise<Prices> | undefined;

function readPrices(): Promise<Prices> {
  const data = process.env.ROOM_DESIGN_WENDELBO_PRICES;
  const file = wendelboPreview() ? process.env.ROOM_DESIGN_WENDELBO_PRICE_FILE : undefined;
  return prices ??= Promise.resolve().then(() =>
    data ? gunzipSync(Buffer.from(data, "base64")).toString("utf8") : file ? readFile(file, "utf8") : "{}"
  ).then(text => {
      const parsed: unknown = JSON.parse(text);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Prices : {};
    })
    .catch(() => { prices = undefined; return {}; });
}

function groupLabel(group: string) {
  if (group === "fixed") return "Заводская отделка по артикулу";
  if (group === "com") return "Ткань заказчика (COM)";
  return Number(group) > 8 ? `Кожа, группа ${group}` : `Ткань, группа ${group}`;
}

function optionLabel(option: Option) {
  const label = option.title
    .replace(/\bmodule\b/gi, "модуль").replace(/\b(\d+(?:\.\d+)?)\s*-?seater\b/gi, "$1 мест.")
    .replace(/\bside left\b|\bleft arm\b|\bleft side\b/gi, "левый")
    .replace(/\bside right\b|\bright arm\b|\bright side\b/gi, "правый")
    .replace(/\bBlack.stained oak\b/gi, "чёрный дуб").replace(/\bDark brown.stained oak\b/gi, "тёмно-коричневый дуб")
    .replace(/\bLight oak\b/gi, "светлый дуб").replace(/\bLarge\b/gi, "большой")
    .replace(/\bMedium\b/gi, "средний").replace(/\bSmall\b/gi, "малый");
  return `${label} · ${option.sku}${option.fastTrack ? " · Fast Track, ЕС" : ""}`;
}

function makeVariant(option: Option, group: string) {
  const [width, depth, height] = option.dimensions ?? [];
  const dimensions = width && depth ? [width, depth, height].filter(Boolean).join(" × ") + " мм" : "";
  return {
    id: `${option.id}-${group}`, article: option.sku, option, group, finish: groupLabel(group),
    size: optionLabel(option),
    specs: [
      { name: "Размеры", value: dimensions },
      { name: "Чехол", value: option.cover },
      { name: "Примечание фабрики", value: option.status },
      { name: "Серия поставки", value: option.fastTrack ? "Fast Track, производство в ЕС" : "" },
    ].filter(({ value }) => value),
  };
}

function makeVariants(item: Item) {
  return item.options.flatMap(option => option.groups.map(group => makeVariant(option, group)));
}
type Variant = ReturnType<typeof makeVariant>;

function catalogType(item: Item) {
  return ({ "dining-table": "dining_table", "coffee-table": "coffee_table", "side-table": "coffee_table", cabinet: "shelving" } as Record<string, string>)[item.type] ?? item.type;
}

function productFor(item: Item, variant: Variant | undefined, priceList: Prices, rate: Rate): FurnitureCatalogProduct {
  const [widthMm, depthMm, heightMm] = variant?.option.dimensions ?? [null, null, null];
  const cents = variant && priceList[variant.option.id]?.[variant.group];
  const quote = rate.quote;
  const price = quote && typeof cents === "number" && Number.isSafeInteger(cents) && cents > 0
    ? rublesWithCurrencyMarkup(cents, quote.rublesPerEuro, multiplier) : 0;
  return {
    id: `wendelbo:${item.id}`, source: "wendelbo", sourceId: item.id,
    brand: "Wendelbo", brandId: "wendelbo", collection: item.collection,
    name: item.name, article: variant?.article ?? "", variantCodes: [...new Set(item.options.map(option => option.sku).filter(Boolean))], category: item.label, subtype: item.label,
    catalogType: catalogType(item), material: variant?.finish ?? "", color: "",
    url: item.official, image: variant?.option.image ?? item.main[0], images: item.main,
    available: false, price, priceUnit: variant?.option.part === "module" ? "модуль" : undefined, oldPrice: 0,
    priceNotice: price > 0 ? wendelboPriceNotice : undefined,
    widthMm: widthMm ?? null, depthMm: depthMm ?? null, heightMm: heightMm ?? null,
    description: item.description,
    parameters: [
      ...(variant?.option.part === "module" ? [{ name: "Единица цены", value: "За модуль" }] : []),
      ...(variant?.specs ?? []),
      ...(item.designer ? [{ name: "Профиль дизайнера", value: `/catalog/brands/wendelbo/designers/${item.designer}` }] : []),
    ],
  };
}

export async function loadWendelboCatalog() {
  if (!wendelboEnabled()) return [];
  const [priceList, rate] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return catalog.products.map(item => {
    const option = item.options[0];
    const primary = option && makeVariant(option, option.groups[0]);
    return productFor(item, primary, priceList, rate);
  });
}

export function wendelboArticleVariant(id: string, query: string) {
  const article = query.trim().toUpperCase();
  const option = byId.get(id)?.options.find(entry => entry.sku.toUpperCase() === article);
  return option ? makeVariant(option, option.groups[0]).id : undefined;
}

export async function loadWendelboSelection(id: string, variantId?: string) {
  if (!wendelboEnabled()) return null;
  const item = byId.get(id);
  if (!item) return null;
  const variants = makeVariants(item);
  const variant = variantId === undefined ? variants[0] : variants.find(entry => entry.id === variantId);
  if (variantId !== undefined && !variant) return null;
  const [priceList, rate] = await Promise.all([readPrices(), getCabinetEuroRate()]);
  return {
    item, variant, variants, product: productFor(item, variant, priceList, rate),
    fabrics: variant ? upholstery[variant.group] ?? [] : [],
    effectiveDate: rate.quote?.effectiveDate, stale: rate.stale,
  };
}
