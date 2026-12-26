import "server-only";
import { readFile, stat } from "node:fs/promises";

type Retail = { price: number; oldPrice: number };
type Snapshot = { furniture?: Record<string, unknown> };
type Product = Retail & { id: string };
type PriceOptions = { variant?: string; fabric?: string };
let snapshot: { key: string; data: Promise<Snapshot | undefined> } | undefined;

async function readPreviewPrices() {
  const path = process.env.NODE_ENV === "development" && process.env.ROOM_DESIGN_PREVIEW_CATALOG_PRICES_FILE;
  if (!path) return undefined;
  const file = await stat(path).catch(() => undefined);
  if (!file) return undefined;
  const key = [path, file.ino, file.mtimeMs].join(":");
  if (snapshot?.key !== key) {
    snapshot = { key, data: readFile(path, "utf8").then<Snapshot>(JSON.parse).catch(() => undefined) };
  }
  return snapshot.data;
}

function validPrice(price: unknown): price is number {
  return typeof price === "number" && Number.isFinite(price) && price >= 0;
}

function retailPrice(prices: Record<string, unknown> | undefined, id: string): Retail | undefined {
  const retail = prices?.[id] as Partial<Retail> | undefined;
  if (validPrice(retail?.price) && validPrice(retail?.oldPrice)) {
    return { price: retail.price, oldPrice: retail.oldPrice };
  }
}

export async function applyPreviewCatalogRetail<T extends Product>(products: T[]) {
  const prices = (await readPreviewPrices())?.furniture;
  if (!prices) return products;

  let updated: T[] | undefined;
  products.forEach((product, index) => {
    const retail = retailPrice(prices, product.id);
    if (!retail || (retail.price === product.price && retail.oldPrice === product.oldPrice)) return;
    updated ??= products.slice();
    updated[index] = { ...product, ...retail };
  });
  return updated ?? products;
}

export async function previewCatalogSelectionPrice(
  product: { id: string; source: string; sourceId: string },
  { variant, fabric }: PriceOptions = {},
) {
  const prices = (await readPreviewPrices())?.furniture;
  if (!prices) return undefined;
  const retail = retailPrice(prices, product.id);
  if (!variant && !fabric) return retail?.price;

  const query = new URLSearchParams();
  if (variant) query.set("variant", variant);
  if (fabric) query.set("fabric", fabric);
  const url = new URL("/favorites/specification/item", "https://roomdesign.com.ru");
  url.searchParams.set("href", `/catalog/products/${product.source}/${encodeURIComponent(product.sourceId)}?${query}`);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6_000), next: { revalidate: 300 } });
    if (!response.ok) return undefined;
    const item = await response.json();
    return validPrice(item?.price) ? item.price : undefined;
  } catch {
    return undefined;
  }
}
