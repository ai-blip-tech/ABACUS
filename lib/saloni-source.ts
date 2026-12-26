import "server-only";

import { cache } from "react";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { readSaloniPrices, type SaloniPriceEntry } from "./saloni-price-data.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import type { FurnitureCatalogProduct } from "./furniture-catalog.ts";
import { saloniPreview, saloniPublished, saloniSlug } from "./saloni-brand.ts";
import fabrics from "./saloni-fabrics.json" with { type: "json" };
import naturalWood from "./saloni-natural-wood.json" with { type: "json" };
import generatedItems from "./saloni-products.json" with { type: "json" };

type SaloniItem = {
  id: string; name: string; url?: string; category?: string; catalogType?: string; label?: string; subtype?: string;
  description?: string; parameters?: FurnitureCatalogProduct["parameters"];
  photoSources: string[]; whiteBackground?: string; technical?: string; specification?: string; model?: string;
};

type SaloniVariant = { id: string; finish: string; size: string; article?: string; price: number; entry: SaloniPriceEntry };
const items: SaloniItem[] = generatedItems;
const byId = new Map(items.map(item => [item.id, item]));
const woodByProduct: Partial<Record<string, {surface: string; samples: {name: string; image: string}[]}>> = naturalWood;
const photoRoot = "/brands/saloni/products";
const active = () => saloniPreview() || saloniPublished();

// The factory list is denominated in USD. Use its numeric amounts with the EUR/RUB
// rate per Room Design's Saloni pricing rules.
export const saloniFabricGroups = [
  ["Standard", 0], ["Elite", 6], ["Luxury", 12], ["King", 18],
  ["Royal", 24], ["Highlux", 30], ["Highking", 50],
] as const;
const withoutFabricGroup = [["", 0]] as const;

const pricing = cache(async (): Promise<{
  prices: Record<string, SaloniPriceEntry[]>;
  rate: Awaited<ReturnType<typeof getCabinetEuroRate>> | null;
}> => {
  const prices = await readSaloniPrices("factory");
  if (!prices) return { prices: {}, rate: null };
  return { prices, rate: await getCabinetEuroRate() };
});

function variants(item: SaloniItem, entries: SaloniPriceEntry[], rate: number | undefined): SaloniVariant[] {
  const groups = item.catalogType === "sofa" || !item.catalogType ? saloniFabricGroups : withoutFabricGroup;
  const labelCounts = new Map<string, number>();
  for (const entry of entries) labelCounts.set(entry.label, (labelCounts.get(entry.label) ?? 0) + 1);
  return entries.flatMap(entry => (entry.fabricPriced === false ? withoutFabricGroup : groups).map(([name, markup]) => ({
    id: name ? `${entry.id}-${name.toLowerCase()}` : entry.id,
    finish: name,
    size: labelCounts.get(entry.label) === 1 ? entry.label : `${entry.label} (${entry.article ?? entry.id})`,
    article: entry.article,
    price: rate ? rublesWithCurrencyMarkup(entry.cents, rate, 0.6 * 5.5 * (1 + markup / 100)) : 0,
    entry,
  })));
}

function catalogProduct(item: SaloniItem, variant?: SaloniVariant): FurnitureCatalogProduct {
  const photos = item.photoSources.map((_, index) =>
    `${photoRoot}/${item.id}/${index === 0 ? "cover" : `view-${index}`}.webp`);
  if (item.whiteBackground) photos.unshift(`${photoRoot}/${item.id}/white-background.webp`);
  const [widthMm, depthMm, heightMm] = variant?.entry.dimensions ?? [null, null, null];
  return {
    id: `saloni:${item.id}`,
    source: saloniSlug,
    sourceId: item.id,
    brand: "Saloni",
    brandId: saloniSlug,
    name: [item.label ?? "Диван", item.name].filter(Boolean).join(" "),
    article: variant?.article ?? "",
    url: item.url ?? "",
    image: photos[0] ?? "",
    images: photos.slice(1),
    category: item.category ?? "Диваны",
    subtype: item.subtype ?? item.label ?? "Модульный диван",
    catalogType: item.catalogType ?? "sofa",
    available: false,
    price: variant?.price ?? 0,
    oldPrice: 0,
    widthMm,
    depthMm,
    heightMm,
    material: "",
    color: "",
    description: item.description ?? "",
    parameters: item.parameters ?? [],
    model3dUrl: item.model,
  };
}

export const loadSaloniCatalog = cache(async (): Promise<FurnitureCatalogProduct[]> => {
  if (!active()) return [];
  const { prices, rate } = await pricing();
  return items.map(item => {
    const entries = prices[item.id] ?? [];
    const entry = entries[0];
    const [variant] = entry ? variants(item, [entry], rate?.quote?.rublesPerEuro) : [];
    const product = catalogProduct(item, variant);
    // Product options have exact prices. The catalogue tile shows the price of
    // the least expensive confirmed option.
    return {
      ...product,
      variantCodes: [...new Set(entries.flatMap(option => option.article ? [option.article] : []))],
      priceFrom: entries.length > 1 || (product.catalogType === "sofa" && Boolean(entry)),
    };
  });
});

export async function loadSaloniSelection(id: string, selectedId?: string, selectedFabric?: string) {
  const item = active() ? byId.get(id) : undefined;
  if (!item) return null;
  const { prices, rate } = await pricing();
  const entries = prices[id] ?? (item.catalogType === "sofa" || !item.catalogType
    ? [{ id: "configuration", label: "По запросу", cents: 0 }] : []);
  const options = variants(item, entries, rate?.quote?.rublesPerEuro);
  const variant = selectedId ? options.find(option => option.id === selectedId) : options[0];
  if (selectedId && !variant) return null;
  const fabricGroups: Record<string, string[]> = fabrics;
  const fabricOptions = fabricGroups[variant?.finish ?? ""] ?? [];
  if (selectedFabric && !fabricOptions.includes(selectedFabric)) return null;
  return { item, options, variant, selectedFabric, fabricOptions, naturalWood: woodByProduct[id], product: catalogProduct(item, variant),
    stale: rate?.stale, effectiveDate: rate?.quote?.effectiveDate };
}

export async function loadSaloniProduct(id: string) {
  return (await loadSaloniSelection(id))?.product ?? null;
}
