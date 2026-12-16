import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const origin = process.argv[2];
const packedPrices = process.env.ROOM_DESIGN_CALIA_ITALIA_PRICES;
assert.ok(origin && packedPrices, "Calia Italia smoke requires the origin and private price data");

const prices = JSON.parse(gunzipSync(Buffer.from(packedPrices, "base64")).toString("utf8"));
const catalog = JSON.parse(await readFile(new URL("../lib/calia-italia-products.json", import.meta.url), "utf8"));
const brand = "/catalog/brands/calia-italia";
const productRoute = "/catalog/products/calia-italia/";
const catalogApi = "/api/catalog?scope=furniture&type=all";

async function request(path, method = "GET") {
  const response = await fetch(new URL(path, origin), { method, signal: AbortSignal.timeout(45_000) });
  assert.equal(response.status, 200, path);
  return response;
}

async function page(path, ...required) {
  const html = await (await request(path)).text();
  for (const text of required) assert.ok(html.includes(text), `${path}: missing ${text}`);
  assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/);
  assert.ok(!html.includes("ROOM_DESIGN_CALIA_ITALIA_PRICES"), "Private price data must stay on the server");
  return html;
}

const { quote } = await (await request("/api/cabinet-euro-rate")).json();
assert.ok(quote?.rublesPerEuro > 0, "Calia Italia requires a Bank of Russia EUR quote");
const rate = BigInt(Math.round(quote.rublesPerEuro * 10_000));

function expectedPrice(key) {
  const cents = prices[key];
  if (!cents) return 0;
  // 55% of list × 1.4 freight × 2 markup × 105% of the exchange rate.
  return Number((BigInt(cents) * 15_400n * rate * 105n + 500_000_000_000n) / 1_000_000_000_000n);
}

const listing = `${catalogApi}&brands=brand%3Acalia%20italia&limit=30`;
const batches = await Promise.all(Array.from({ length: Math.ceil(catalog.length / 30) }, async (_, index) => {
  const batch = await (await request(`${listing}&page=${index + 1}`)).json();
  assert.equal(batch.total, catalog.length, "The public catalog must contain every Calia Italia card");
  return batch.products;
}));
const entries = new Map(batches.flat().map(product => [product.sourceId, product]));
assert.equal(entries.size, catalog.length);
for (const item of catalog) {
  const product = entries.get(item.id);
  const variant = item.variants[0];
  assert.equal(product?.source, "calia-italia", item.id);
  assert.equal(product.article, variant.article, item.id);
  assert.equal(product.price, expectedPrice(`${item.id}/${variant.id}`), `Retail price mismatch for ${item.id}`);
}

await Promise.all([
  page("/catalog/brands?category=furniture", `href="${brand}"`),
  page(brand, "Calia Italia", "С 1965 года", "Показать ещё"),
  page(`${brand}?tab=about`, "Мягкая мебель из Матеры", "I Sassi на выставке"),
  page("/designers", "Саверио Калиа", "Грация Лионетти", "Bunker Studio Firenze"),
  page(`${brand}/designers/grazia-lionetti`, "Грация Лионетти", `${productRoute}hotel-poltrona`),
  page(`${brand}/designers/bunker-studio-firenze`, "Bunker Studio Firenze", `${productRoute}i-sassi`),
  page(`${productRoute}hotel-poltrona`, "Саверио Калиа", "Грация Лионетти", "Технический паспорт производителя (PDF)"),
  page(`${productRoute}norman`, "Цена по запросу", "760 × 860 × 750 мм"),
]);

const selectedId = "f2742-354-ta";
const selectedPath = `${productRoute}i-sassi?variant=${selectedId}`;
const [{ products: [selected] }, selectedHtml, sitemap, photo] = await Promise.all([
  request(`${catalogApi}&ids=calia-italia%3Ai-sassi&variant=${selectedId}`).then(response => response.json()),
  page(selectedPath, "F2742-354", "2450 × 1040 × 760 мм", "Фотографии от Calia Italia", "Примерить в интерьере",
    `/in-my-room/index.html?source=calia-italia&amp;product=i-sassi&amp;variant=${selectedId}`, `href="${brand}/designers/bunker-studio-firenze"`),
  (await request("/sitemap.xml")).text(),
  request(entries.get("i-sassi").image, "HEAD"),
]);
assert.equal(selected.article, "F2742-354");
assert.equal(selected.widthMm, 2450);
assert.equal(selected.price, expectedPrice(`i-sassi/${selectedId}`));
assert.ok(selected.price > entries.get("i-sassi").price);
assert.ok(selectedHtml.includes(`${selected.price.toLocaleString("ru-RU")} ₽`));
assert.ok(selectedHtml.indexOf('id="factory-photos"') > selectedHtml.indexOf('class="public-product-slider"'));
assert.match(photo.headers.get("content-type") || "", /^image\/webp/i);
assert.ok(sitemap.includes(`<loc>https://roomdesign.com.ru${brand}</loc>`));
assert.ok(sitemap.includes(`<loc>https://roomdesign.com.ru${productRoute}i-sassi</loc>`));

console.log(`CALIA_ITALIA_RELEASE_SMOKE=PASSED; products=${entries.size}; priced=${[...entries.values()].filter(product => product.price > 0).length}`);
