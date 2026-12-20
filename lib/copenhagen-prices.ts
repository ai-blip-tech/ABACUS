import "server-only";
import { gunzipSync } from "node:zlib";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";

// DIMS Liste EUR 23062026, SKU (E) -> Sales price EX Vat EUR (H), in cents.
export function copenhagenRubles(cents: unknown, rate?: number) {
  if (typeof cents !== "number" || !Number.isSafeInteger(cents) || cents <= 0 ||
      !rate || !Number.isFinite(rate) || rate <= 0) return 0;
  return rublesWithCurrencyMarkup(cents, rate, 0.75 * 1.4 * 2);
}

let cached: {raw: string; prices: Record<string, unknown>} | undefined;

export async function copenhagenPriceLookup() {
  const file = resolve(process.env.ROOM_DESIGN_DATA_DIR || process.env.DATA_DIR || "data",
    "storage", "101-copenhagen-prices.json");
  const packed = process.env.ROOM_DESIGN_101_COPENHAGEN_PRICES;
  const raw = packed || await readFile(file, "utf8").catch(error => {
    if (error.code !== "ENOENT") throw error;
    return "";
  });
  if (!raw) return () => 0;
  if (cached?.raw !== raw) {
    try {
      cached = {raw, prices: JSON.parse(packed ? gunzipSync(Buffer.from(raw, "base64")).toString("utf8") : raw)};
    } catch {
      throw new Error("Invalid private 101 Copenhagen price data");
    }
  }
  const {prices} = cached;
  const {quote} = await getCabinetEuroRate();
  return (sku: string) => copenhagenRubles(prices[sku], quote?.rublesPerEuro);
}

export async function priceCopenhagenCards<T extends {source?: string; article?: string; price: number}>(items: T[]) {
  if (!items.some(item => item.source === "101-copenhagen")) return items;
  const priceFor = await copenhagenPriceLookup();
  let updated: T[] | undefined;
  items.forEach((item, index) => {
    if (item.source !== "101-copenhagen") return;
    const price = priceFor(item.article || "");
    if (price === item.price) return;
    updated ??= items.slice();
    updated[index] = {...item, price};
  });
  return updated ?? items;
}
