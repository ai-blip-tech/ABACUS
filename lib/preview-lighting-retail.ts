import "server-only";
import { readFile } from "node:fs/promises";

const brands = new Set(["lumen-center", "laudarte", "united-alabaster"]);
type RetailPrices = Record<string, Record<string, unknown>>;
let prices: Promise<RetailPrices | undefined> | undefined;

function priceFile() {
  return process.env.NODE_ENV === "development" ? process.env.ROOM_DESIGN_PREVIEW_LIGHTING_PRICES_FILE : undefined;
}

function validPrice(price: unknown): price is number {
  return typeof price === "number" && Number.isFinite(price) && price >= 0;
}

function readPreviewPrices() {
  const path = priceFile();
  if (!path) return undefined;
  return prices ??= readFile(path, "utf8").then<RetailPrices>(JSON.parse).catch(() => undefined);
}

export async function previewLightingPrices(source: string) {
  return brands.has(source) ? (await readPreviewPrices())?.[source] : undefined;
}

export function previewLightingPrice(prices: Record<string, unknown> | undefined, id: string) {
  const price = prices?.[id];
  return validPrice(price) ? price : undefined;
}

export async function applyPreviewLightingPrices<T extends { source: string; sourceId: string; price: number }>(products: T[]) {
  const snapshot = await readPreviewPrices();
  if (!snapshot) return products;
  return products.map(product => {
    if (!brands.has(product.source)) return product;
    const price = previewLightingPrice(snapshot[product.source], product.sourceId);
    return price === undefined || price === product.price ? product : { ...product, price };
  });
}

export async function previewLightingSelectionPrice(source: string, id: string, variant?: string) {
  const price = previewLightingPrice(await previewLightingPrices(source), id);
  if (price === undefined || !variant) return price;

  const query = new URLSearchParams({ variant });
  const url = new URL("/favorites/specification/item", "https://roomdesign.com.ru");
  url.searchParams.set("href", `/catalog/products/${source}/${encodeURIComponent(id)}?${query}`);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6_000), next: { revalidate: 300 } });
    if (!response.ok) return undefined;
    const item = await response.json();
    return validPrice(item?.price) ? item.price : undefined;
  } catch {
    return undefined;
  }
}
