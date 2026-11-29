import assert from "node:assert/strict";

const base = process.argv[2];
assert.ok(base, "Pass the Room Design origin to check");

async function request(path, options = {}) {
  return fetch(new URL(path, base), { signal: AbortSignal.timeout(30_000), ...options });
}

async function page(path, ...expected) {
  const response = await request(path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  for (const text of expected) assert.ok(html.includes(text), `${path}: expected ${text}`);
  return html;
}

await page("/", 'href="/catalog/brands"', "Все производители");
await page("/catalog/brands", 'href="/catalog/brands/fuga"');
const fugaPath = "/catalog/brands/fuga";
const fuga = await page(fugaPath, "Мебельная фабрика", "С 1991 года", "О фабрике", "Только в наличии");
assert.ok(!fuga.includes("Современная мебель с характером"));
const typeOptions = fuga.match(/<select\b[^>]*name="type"[^>]*>(.*?)<\/select>/s)?.[1] ?? "";
const [allTypes, ...categories] = [...typeOptions.matchAll(/<option\b[^>]*>(.*?)<\/option>/gs)]
  .map(([, label]) => label);
assert.equal(allTypes, "Все категории");
assert.ok(categories.length > 1);
assert.deepEqual(categories, [...categories].sort((first, second) => first.localeCompare(second, "ru-RU")));
await page(`${fugaPath}?tab=about`, "Как работает фабрика", "Один день в FUGA", "Каталоги FUGA");
await page("/catalog/brands/fuga?type=tv_stand", "FUG00143", "/catalog/products/norrmobler/26096", "Посмотреть товар");

const tvList = `${fugaPath}?type=tv_stand`;
const mest = await page(`/catalog/products/norrmobler/26096?from=${encodeURIComponent(tvList)}`,
  "FUG00143", "Вернуться в каталог FUGA", `href="${tvList}"`);
assert.match(mest, /<a\b[^>]*target="_blank"[^>]*>Примерить в интерьере<\/a>/);

const mikelPath = "/catalog/products/norrmobler/23198";
const mikel = await page(mikelPath, "FUG00016", "Фотографии от FUGA", "Открыть фото фабрики 1 на весь экран",
  "Открыть фото 1 на весь экран", "Примерить в интерьере", "Заказать", "Запросить");
assert.ok(!mikel.includes("Открыть этот артикул у партнёра"), mikelPath);
await page("/catalog/products/norrmobler/29335", "FUG00279", "Есть у поставщика");
assert.equal((await request("/catalog/products/norrmobler/nonexistent-release-check")).status, 404);
await page("/sitemap.xml", "https://roomdesign.com.ru/catalog/brands/fuga", `https://roomdesign.com.ru${mikelPath}`);

const photo = await request("/catalog-brand-photos/fuga/mikel-armchair-1.webp", { method: "HEAD" });
assert.equal(photo.status, 200, "FUGA gallery asset");
assert.match(photo.headers.get("content-type") || "", /^image\/webp/i);

assert.equal((await request("/api/cabinet-order", { method: "HEAD" })).status, 204, "Order mail readiness");
console.log("PUBLIC_CATALOG_RELEASE_SMOKE=PASSED");
