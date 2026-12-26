import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const origin = process.argv[2];
const preview = process.argv.includes("--preview");
const packedPrices = process.env.ROOM_DESIGN_WENDELBO_PRICES;
assert.ok(origin && packedPrices, "Wendelbo smoke requires the origin and server-side price data");

const prices = JSON.parse(gunzipSync(Buffer.from(packedPrices, "base64")).toString("utf8"));
const { products } = JSON.parse(await readFile(new URL("../lib/wendelbo-products.json", import.meta.url), "utf8"));
const brand = "/catalog/brands/wendelbo";
const productPath = "/catalog/products/wendelbo/";
const notice = "По прайсу с 1 февраля 2027 года";

async function request(path, method = "GET") {
  const response = await fetch(new URL(path, origin), { method, signal: AbortSignal.timeout(90_000) });
  assert.equal(response.status, 200, path);
  return response;
}

async function page(path, expected) {
  const html = await (await request(path)).text();
  for (const text of expected) assert.ok(html.includes(text), `${path}: expected ${text}`);
  if (!preview) assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/);
  assert.ok(!html.includes("ROOM_DESIGN_WENDELBO_PRICES"), "Private price configuration must stay on the server");
  return html;
}

const { quote } = await (await request("/api/cabinet-euro-rate")).json();
assert.ok(quote?.rublesPerEuro > 0, "Wendelbo requires a Bank of Russia EUR quote");

function expectedRetail(option, group) {
  const cents = option && prices[option]?.[group];
  if (!cents) return 0;
  // 60% of list × 1.4 freight × 1.76 markup × 105% of the exchange rate.
  const rate = BigInt(Math.round(quote.rublesPerEuro * 10_000));
  return Number((BigInt(cents) * 14_784n * rate * 105n + 500_000_000_000n) / 1_000_000_000_000n);
}

const query = "/api/catalog?scope=furniture&type=all&brands=brand%3Awendelbo&limit=30";
const batches = await Promise.all(Array.from({ length: Math.ceil(products.length / 30) }, async (_, index) => {
  const batch = await (await request(`${query}&page=${index + 1}`)).json();
  assert.equal(batch.total, products.length);
  return batch.products;
}));
const indexed = new Map(batches.flat().map(product => [product.sourceId, product]));
assert.equal(indexed.size, products.length);
for (const item of products) {
  const option = item.options[0];
  const card = indexed.get(item.id);
  assert.equal(card?.source, "wendelbo", item.id);
  assert.equal(card.article, option?.sku ?? "", item.id);
  const price = expectedRetail(option?.id, option?.groups[0]);
  assert.equal(card.price, price, `Retail price for ${item.id}`);
  assert.equal(card.priceNotice, price > 0 ? notice : undefined, item.id);
}

const chairPhoto = "/catalog-brand-photos/wendelbo/products/panorama-lounge-chair/editorial.webp";
const chairQuery = new URLSearchParams({ q: "Кресло Panorama Lounge" });
const chairList = await (await request(`${brand}/items?${chairQuery}`)).json();
assert.equal(chairList.products.length, 1);
assert.equal(chairList.products[0].editorial?.image, chairPhoto);
assert.equal(chairList.products[0].href, productPath + "panorama-lounge-chair");
const chairAsset = await request(chairPhoto, "HEAD");
assert.match(chairAsset.headers.get("content-type") ?? "", /image\/webp/);
await Promise.all([
  page("/catalog/brands", [`href="${brand}"`]),
  page(brand, ["Товары Wendelbo", "1 февраля 2027 года"]),
  page(productPath + "panorama-lounge-chair", ["Кресло Panorama Lounge", chairPhoto, notice]),
  page(productPath + "boketto", ["Фотографии от Wendelbo", "за модуль", notice]),
  page(productPath + "expose", ["Цена по запросу"]),
]);

for (const group of ["2", "3"]) {
  const params = new URLSearchParams({ ids: "wendelbo:aero", variant: `104-2-1-${group}` });
  const { products: matches } = await (await request(`/api/catalog?${params}`)).json();
  assert.equal(matches.length, 1);
  assert.equal(matches[0].price, expectedRetail("104-2-1", group));
}
const table = await (await request(`${brand}/items?q=WDT-PA-12`)).json();
assert.equal(table.products.length, 1);
assert.match(table.products[0].href, /variant=wdt-pa-12-fixed$/);
assert.match(table.products[0].image, /main-2\.webp$/);

if (!preview) {
  const sitemap = await (await request("/sitemap.xml")).text();
  assert.ok(sitemap.includes(`<loc>https://roomdesign.com.ru${brand}</loc>`), "Wendelbo missing from sitemap");
}
console.log(`WENDELBO_RELEASE=verified; cards=${indexed.size}; prices, date notice, variant selection and editorial images verified`);
