import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const origin = process.argv[2];
const preview = process.argv.includes("--preview");
assert.ok(origin, "Cattelan smoke requires the target origin");
if (!process.env.ROOM_DESIGN_CATTELAN_PRICE_FILE) process.loadEnvFile();
assert.ok(process.env.ROOM_DESIGN_CATTELAN_PRICE_FILE, "Missing server-side Cattelan prices");
const prices = JSON.parse(await readFile(process.env.ROOM_DESIGN_CATTELAN_PRICE_FILE, "utf8"));
const data = JSON.parse(await readFile(new URL("../lib/cattelan-italia-products.json", import.meta.url), "utf8"));
const products = new Map(data.products.map(item => [item.id, item]));
const brand = "/catalog/brands/cattelan-italia";
const detail = "/catalog/products/cattelan-italia/";

async function get(path, method = "GET") {
  const response = await fetch(new URL(path, origin), { method, signal: AbortSignal.timeout(60_000) });
  assert.equal(response.status, 200, path);
  return response;
}

async function page(path, expected, indexed = false) {
  const html = await (await get(path)).text();
  for (const fragment of expected) assert.ok(html.includes(fragment), `${path}: expected ${fragment}`);
  if (indexed && !preview) assert.doesNotMatch(html, /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/);
  return html;
}

const { quote } = await (await get("/api/cabinet-euro-rate")).json();
assert.ok(quote?.rublesPerEuro > 0, "Cattelan requires a Bank of Russia EUR quote");
const rate = BigInt(Math.round(quote.rublesPerEuro * 10_000));
const retail = (id, option) => Number(
  (BigInt(prices[id][option]) * 14_784n * rate * 105n + 500_000_000_000n) / 1_000_000_000_000n,
);
const catalog = "/api/catalog?scope=furniture&type=all&brands=cattelan-italia&limit=30";
const seen = new Set();
for (let start = 1; start <= Math.ceil(products.size / 30); start += 3) {
  const pages = await Promise.all(Array.from(
    { length: Math.min(3, Math.ceil(products.size / 30) - start + 1) },
    async (_, offset) => (await get(`${catalog}&page=${start + offset}`)).json(),
  ));
  for (const batch of pages) {
    assert.equal(batch.total, products.size);
    for (const card of batch.products) {
      assert.equal(card.source, "cattelan-italia");
      assert.ok(!seen.has(card.sourceId), "Duplicate product in Cattelan catalog");
      seen.add(card.sourceId);
      assert.equal(card.price, retail(card.sourceId, products.get(card.sourceId).options[0].id), card.sourceId);
    }
  }
}
assert.equal(seen.size, products.size);

const model = products.get("atrium-keramik");
const first = model.options[0];
const second = model.options.find(option => retail(model.id, option.id) !== retail(model.id, first.id));
assert.ok(second, "Expected distinct prices for two Atrium Keramik variants");
for (const option of [first, second]) {
  const params = new URLSearchParams({ ids: `cattelan-italia:${model.id}`, variant: option.id });
  const { products: matches } = await (await get(`/api/catalog?${params}`)).json();
  assert.equal(matches.length, 1);
  assert.equal(matches[0].price, retail(model.id, option.id));
}

for (const id of ["biagio", "terminal-keramik-drive", "nettuno-wood", "julian-7ec0c7b6"]) {
  const item = products.get(id);
  const params = new URLSearchParams({ q: item.name });
  const { products: matches } = await (await get(`${brand}/items?${params}`)).json();
  const match = matches.find(card => card.id === `cattelan-italia:${id}`);
  assert.equal(match?.editorial?.image, item.editorial, id);
  assert.equal(match.editorial.fullFrame, true, id);
  const asset = await get(item.editorial, "HEAD");
  assert.match(asset.headers.get("content-type") ?? "", /^image\/webp\b/);
}
const designers = JSON.parse(await readFile(new URL("../lib/cattelan-italia-designers.json", import.meta.url), "utf8"));
const paolo = `${brand}/designers/paolo-cattelan`;
const lorenzo = `${brand}/designers/lorenzo-remedi`;
await Promise.all([
  page("/catalog/brands", [`href="${brand}"`]),
  page(brand, ["Товары Cattelan Italia"], true),
  page(`${brand}?tab=about`, [`href="${paolo}"`, `href="${lorenzo}"`]),
  page(detail + model.id, [`href="${paolo}"`, `href="${lorenzo}"`, "Фотографии от Cattelan Italia"], true),
  page(detail + "biagio", ["Прикроватная тумба Biagio"], true),
  page("/designers?q=Cattelan+Italia", designers.designers.map(person =>
    `href="${person.existingHref ?? `${brand}/designers/${person.slug}`}"`)),
  page(lorenzo, ["Лоренцо Ремеди", "data-monochrome", `href="${detail + model.id}"`], true),
]);
if (!preview) {
  const sitemap = await (await get("/sitemap.xml")).text();
  assert.ok(sitemap.includes(`<loc>https://roomdesign.com.ru${brand}</loc>`));
  assert.ok(sitemap.includes(`<loc>https://roomdesign.com.ru${lorenzo}</loc>`));
}

console.log(`CATTELAN_RELEASE=verified; cards=${seen.size}; retail prices, editorial photos and designers verified`);
