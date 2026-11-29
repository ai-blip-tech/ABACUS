import "server-only";
import { getCabinetEuroRate } from "./cabinet-euro-rate.ts";
import { rublesWithCurrencyMarkup } from "./catalog-currency.ts";
import { catalogFactoryBaseSelection } from "./public-product-variants.ts";

const priceData = process.env.ROOM_DESIGN_FUGA_PRICE_DATA;
const factoryPrices: Record<string, unknown> = priceData
  ? JSON.parse(Buffer.from(priceData, "base64").toString("utf8"))
  : {};

export function catalogFactoryPriceEur(selection?: string) {
  const price = selection && factoryPrices[selection];
  return typeof price === "number" && Number.isFinite(price) && price > 0 ? price : undefined;
}

function fugaPriceInRubles(priceEur: number, rublesPerEuro: number) {
  return rublesWithCurrencyMarkup(Math.round(priceEur * 100), rublesPerEuro, 2.5);
}

export async function fugaRetailQuote(priceEur: number) {
  const { quote, stale } = await getCabinetEuroRate();
  if (!quote) return null;
  return {
    rubles: fugaPriceInRubles(priceEur, quote.rublesPerEuro),
    effectiveDate: quote.effectiveDate,
    stale,
  };
}

export async function applyFugaCatalogPrices<T extends Parameters<typeof catalogFactoryBaseSelection>[0] & { price: number; oldPrice: number }>(products: T[]) {
  const prices = products.map(product => catalogFactoryPriceEur(catalogFactoryBaseSelection(product)));
  if (!prices.some(price => price !== undefined)) return products;
  const { quote } = await getCabinetEuroRate();
  return products.map((product, index) => {
    const price = prices[index];
    if (price === undefined) return product;
    return {
      ...product,
      price: quote ? fugaPriceInRubles(price, quote.rublesPerEuro) : 0,
      oldPrice: 0,
    };
  });
}
