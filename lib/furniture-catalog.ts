import type { LightingBrand } from "./lighting-brands.ts";
import { bmHome, carpetBrand, normalizeCarpetProduct } from "./bm-home.ts";
import { loadLightingBrand } from "./lighting-source.ts";
import { loadCaliaItaliaCatalog } from "./calia-italia-source.ts";
import { loadCattelanCatalog } from "./cattelan-italia-source.ts";
import { loadWendelboCatalog } from "./wendelbo-source.ts";
import { loadGiovannettiCatalog } from "./giovannetti-source.ts";
import { loadNaturedesignCatalog } from "./naturedesign-source.ts";
import { loadLumenCenterCatalog } from "./lumen-center-source.ts";
import { loadUnitedAlabasterCatalog } from "./united-alabaster-source.ts";
import { loadLaudarteCatalog } from "./laudarte-source.ts";
import { loadSaloniCatalog } from "./saloni-source.ts";

export type FurnitureCatalogSource = LightingBrand | "norrmobler" | "leve-home" | "lumen-center" | "laudarte" | "united-alabaster" | "naturedesign" | "calia-italia" | "saloni" | "giovannetti" | "wendelbo" | "cattelan-italia";

type Category = { id: string; parentId: string; name: string };

export type FurnitureCatalogProduct = {
  hasModel3D?: boolean; model3dUrl?: string; id: string; sourceId: string; source: FurnitureCatalogSource; name: string; article: string; variantCodes?: string[];
  image: string; images: string[]; url: string; price: number; priceFrom?: boolean; priceUnit?: string; priceNotice?: string; oldPrice: number; available: boolean;
  category: string; subtype: string; catalogType?: string; color: string; material: string; brand: string; brandId?: string; manufacturer?: string; collection?: string;
  widthMm: number | null; depthMm: number | null; heightMm: number | null; description: string;
  parameters: Array<{ name: string; value: string }>; _trail?: string; _updatedAt?: string;
};

export const FURNITURE_CATALOG_SOURCES = [
  { id: "norrmobler" as const, name: "NORR Møbler", feedUrl: "https://norrmobler.ru/yml.php" },
  { id: "leve-home" as const, name: "LEVE HOME", feedUrl: "https://rom-divan.ru/xml/leve.xml" },
];
type FurnitureFeedSource = (typeof FURNITURE_CATALOG_SOURCES)[number]["id"];

export const NORR_ALLOWED_PRODUCT_BRANDS = ["NORR Mobler", "ROM", bmHome, "FUGA", "SEYVAA PARIS", "MOBLIBERICA"] as const;
const normalizeBrand = (value: string) => value.toLocaleUpperCase("ru-RU").replace(/Ё/g, "Е").replace(/[^A-ZА-Я0-9]+/g, " ").trim();
const norrAllowedBrandByKey = new Map(NORR_ALLOWED_PRODUCT_BRANDS.map((brand) => [normalizeBrand(brand), brand]));
norrAllowedBrandByKey.set("NORR CARPETS", bmHome);
norrAllowedBrandByKey.set("NOR CARPETS", bmHome);
norrAllowedBrandByKey.set("NORMOBLER", "NORR Mobler");
export const furnitureBrandForDisplay = (value: string) => {
  const key = normalizeBrand(value);
  return key === "ROM" || key === "NORR MOBLER" || key === "NORMOBLER" ? "NORR Møbler" : carpetBrand(value.trim());
};

type SourceCache = { expiresAt: number; products: FurnitureCatalogProduct[] };
const CATALOG_CACHE_TTL = 30 * 60 * 1000;
const catalogCaches = new Map<FurnitureCatalogSource, SourceCache>();

export const decodeCatalogXml = (value = "") => value
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&nbsp;|&#160;/g, " ")
  .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
  .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

const tag = (source: string, name: string) => decodeCatalogXml(source.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "i"))?.[1] || "");
const allTags = (source: string, name: string) => Array.from(source.matchAll(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${name}>`, "gi")), (match) => decodeCatalogXml(match[1] || "")).filter(Boolean);
const attribute = (source: string, name: string) => decodeCatalogXml(source.match(new RegExp(`(?:^|\\s)${name}=["']([^"']*)["']`, "i"))?.[1] || "");
const primaryProductImage = (images: string[]) => images.find((image) => /\/main\/(?:0*1)(?:\.[a-z0-9]+)?(?:\?|$)/i.test(image)) || images.find((image) => /\/main\//i.test(image)) || images[0] || "";
const centimetersToMillimeters = (value?: string) => { const number = Number(String(value || "").replace(",", ".").replace(/[^\d.]/g, "")); return Number.isFinite(number) && number > 0 ? Math.round(number * 10) : null; };
const dimensionFromSlashValue = (value: string, index: number) => centimetersToMillimeters(value.split("/")[index]);

export function parseFurnitureCatalog(xml: string, source: FurnitureFeedSource,options:{surfaceOnly?:boolean}={}): FurnitureCatalogProduct[] {
  const sourceConfig = FURNITURE_CATALOG_SOURCES.find((item) => item.id === source)!;
  const categories = new Map<string, Category>();
  for (const match of xml.matchAll(/<category\b([^>]*)>([\s\S]*?)<\/category>/gi)) {
    const id = attribute(match[1], "id"); if (!id) continue;
    categories.set(id, { id, parentId: attribute(match[1], "parentId"), name: decodeCatalogXml(match[2]) });
  }
  const categoryTrail = (id: string) => { const names: string[] = []; const visited = new Set<string>(); let current = categories.get(id); while (current && !visited.has(current.id)) { visited.add(current.id); names.push(current.name); current = categories.get(current.parentId); } return names.join(" / "); };
  const products: FurnitureCatalogProduct[] = []; const updatedAt = new Date().toISOString();
  for (const match of xml.matchAll(/<offer\b([^>]*)>([\s\S]*?)<\/offer>/gi)) {
    const attributes = match[1]; const body = match[2]; const sourceId = attribute(attributes, "id"); if (!sourceId) continue;
    const feedAvailable = attribute(attributes, "available").toLowerCase() !== "false";
    const stockValue = tag(body, "stock"); const stock = stockValue === "" ? null : Number(stockValue.replace(",", "."));
    const available = feedAvailable && (source !== "leve-home" || (Number.isFinite(stock) && Number(stock) > 0));
    const params: Record<string, string> = {};
    for (const param of body.matchAll(/<param\b([^>]*)>([\s\S]*?)<\/param>/gi)) { const key = attribute(param[1], "name"); const value = decodeCatalogXml(param[2]); if (key && value && !params[key]) params[key] = value; }
    const surfaceProduct=/(?:^|[^а-я])(керамогранит|плитка|керамическ.{0,10}плит|унитаз|раковин|умывальник|смесител|биде|ванн[аыу]|душев|сантехник)/i.test((params['Тип']||'')+' '+tag(body,'name'));if(options.surfaceOnly&&!surfaceProduct)continue;
    const sourceBrand = source === "norrmobler"
      ? norrAllowedBrandByKey.get(normalizeBrand(params["Бренд"] || params["Производитель"] || ""))||(options.surfaceOnly&&surfaceProduct?(params['Бренд']||params['Производитель']||'NORR Ceramic'):undefined)
      : sourceConfig.name;
    if (!sourceBrand) continue;
    const brand = furnitureBrandForDisplay(sourceBrand);
    const categoryId = tag(body, "categoryId"); const images = allTags(body, "picture"); const name = tag(body, "name"); const image = primaryProductImage(images); if (!name || !image) continue;
    const dimensions = tag(body, "dimensions"); const rawType = tag(body, "Тип") || params["Тип"];
    products.push(normalizeCarpetProduct({
      id: source === "norrmobler" ? sourceId : `${source}:${sourceId}`, sourceId, source, name,
      article: params["Артикул"] || tag(body, "vendorCode") || tag(body, "barcode") || sourceId,
      hasModel3D: /^(да|yes|true|1)$/i.test(params["Есть 3д модель"] || params["Есть 3D модель"] || ""), model3dUrl: tag(body, "model3dUrl") || tag(body, "Model3D") || undefined,
      image, images, url: tag(body, "url"), price: Number(tag(body, "price")) || 0, oldPrice: Number(tag(body, "oldprice")) || 0, available,
      category: categories.get(categoryId)?.name || "Каталог", subtype: rawType || categories.get(categoryId)?.name || "",
      color: params["Цвет"] || params["Цвет корпуса"] || params["Ткань Цвет"] || params["Цвет столешницы"] || "",
      material: params["Материал"] || params["Материал обивки"] || params["Материал корпуса"] || params["Материал столешницы"] || "",
      brand, manufacturer: params["Производитель"] || params["Бренд"] || tag(body, "vendor") || undefined,
      collection: tag(body, "collection") || tag(body, "model") || undefined,
      widthMm: centimetersToMillimeters(params["Габаритная ширина"]) || dimensionFromSlashValue(dimensions, 0),
      depthMm: centimetersToMillimeters(params["Габаритная глубина"]) || dimensionFromSlashValue(dimensions, 1),
      heightMm: centimetersToMillimeters(params["Габаритная высота"]) || dimensionFromSlashValue(dimensions, 2),
      description: tag(body, "description"), parameters: Object.entries(params).map(([paramName, value]) => ({ name: paramName, value })), _trail: categoryTrail(categoryId), _updatedAt: updatedAt,
    }));
  }
  return products;
}

async function loadFurnitureSource(source: (typeof FURNITURE_CATALOG_SOURCES)[number], refresh: boolean, saved: FurnitureCatalogProduct[]) {
  const cached = catalogCaches.get(source.id);
  if (!refresh && cached && cached.expiresAt > Date.now()) return cached.products;
  const response = await fetch(source.feedUrl, {
    headers: { Accept: "application/xml,text/xml" }, cache: "no-store",
    // A healthy NORR export can take well over 30 seconds to generate.
    signal: refresh ? AbortSignal.timeout(source.id === "norrmobler" ? 90_000 : 30_000)
      : saved.length ? AbortSignal.timeout(5000) : undefined,
  });
  if (!response.ok) throw new Error(`${source.name} feed responded with ${response.status}`);
  const xml = await response.text();
  if (refresh || saved.length) {
    const endOfFeed = /<yml_catalog\b/i.test(xml)
      ? /<\/offers>\s*<\/shop>\s*<\/yml_catalog>\s*$/i
      : /<\/offers>\s*<\/shop>\s*$/i;
    if (!endOfFeed.test(xml)) throw new Error(`${source.name} returned an incomplete feed`);
  }
  const products = parseFurnitureCatalog(xml, source.id);
  if ((refresh || saved.length) && !products.length) throw new Error(`${source.name} returned an empty feed`);
  catalogCaches.set(source.id, { expiresAt: Date.now() + CATALOG_CACHE_TTL, products });
  return products;
}

export async function loadFurnitureCatalog({ refreshFeeds = false } = {}) {
  const savedFeeds = refreshFeeds ? [] : await import("./public-furniture-catalog-snapshot.ts")
    .then(module => module.readSavedFurnitureFeeds());
  const [results, lumen, laudarte, unitedAlabaster, naturedesign, caliaItalia, saloni, giovannetti, wendelbo, cattelan, lighting] = await Promise.all([
    Promise.allSettled(FURNITURE_CATALOG_SOURCES.map(source => {
      const saved = savedFeeds.filter(product => product.source === source.id);
      return loadFurnitureSource(source, refreshFeeds, saved).catch(error => {
        if (!saved.length) throw error;
        const existing = catalogCaches.get(source.id);
        if (existing && existing.expiresAt > Date.now()) return existing.products;
        catalogCaches.set(source.id, { expiresAt: Date.now() + 30_000, products: saved });
        return saved;
      });
    })),
    loadLumenCenterCatalog(),
    loadLaudarteCatalog(),
    loadUnitedAlabasterCatalog(),
    loadNaturedesignCatalog(),
    loadCaliaItaliaCatalog(),
    loadSaloniCatalog(),
    loadGiovannettiCatalog(),
    loadWendelboCatalog(),
    loadCattelanCatalog(),
    loadLightingBrand(),
  ]);
  const products = [...results.flatMap((result) => result.status === "fulfilled" ? result.value : []), ...lumen, ...laudarte, ...unitedAlabaster, ...naturedesign, ...caliaItalia, ...saloni, ...giovannetti, ...wendelbo, ...cattelan, ...lighting];
  if (!products.length) throw new Error("No furniture feeds are available");
  const unavailableSources: FurnitureCatalogSource[] = results.flatMap((result, index) => result.status === "rejected" ? [FURNITURE_CATALOG_SOURCES[index].id] : []);
  return { products, unavailableSources };
}
