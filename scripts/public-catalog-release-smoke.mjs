import assert from "node:assert/strict";
import { get as getHttp } from "node:http";

const base = process.argv[2];
assert.ok(base, "Pass the Room Design origin to check");

async function request(path, options = {}) {
  const isDirectory = path === "/catalog/brands" || path.startsWith("/catalog/brands?");
  const timeout = isDirectory ? 90_000 : 30_000;
  try {
    return await fetch(new URL(path, base), { signal: AbortSignal.timeout(timeout), ...options });
  } catch (cause) {
    throw new Error(`Catalog smoke request failed for ${path}`, { cause });
  }
}

async function page(path, ...expected) {
  const response = await request(path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  for (const text of expected) assert.ok(html.includes(text), `${path}: expected ${text}`);
  return html;
}

function assertFactoryPhotosBelowSlider(html, path) {
  const slider = html.indexOf('class="public-product-slider"');
  const galleries = [...html.matchAll(/<section id="factory-photos" class="public-product-photos">/g)];
  assert.equal(galleries.length, 1, path);
  const details = html.indexOf("<article>", slider);
  assert.ok(slider >= 0 && slider < galleries[0].index && galleries[0].index < details, path);
}

await page("/", 'href="/catalog/brands">Бренды</a>', "INTERIORS &amp; OBJECTS", 'href="/designers"');
const brandDirectory = await page("/catalog/brands", '>ROOMDESIGN</a>', "Керамогранит", "Поиск по названию бренда",
  'aria-label="Бренды мебели и света"', 'href="/catalog/brands/fuga"', 'href="/catalog/brands/lumen-center"');
assert.match(brandDirectory, /<a\b[^>]*aria-current="page"[^>]*>Мебель и свет<\/a>/);
await page("/catalog/brands?category=furniture", 'href="/catalog/brands/fuga"', 'href="/catalog/brands/lumen-center"');
const norrBrand = "/catalog/brands/norr-mobler";
await page("/catalog", `href="${norrBrand}"`);
await page(norrBrand, "NORR Møbler", "Товары NORR Møbler", "Конфигуратор фабрики");
const fugaPath = "/catalog/brands/fuga";
const fuga = await page(fugaPath, "Мебельная фабрика", "С 1991 года", "О фабрике", "Только в наличии");
assert.match(fuga, /<a href="\/catalog\/brands"><span aria-hidden="true">← <\/span>Все бренды<\/a>/);
assert.ok(!fuga.includes("Современная мебель с характером"));
const typeOptions = fuga.match(/<select\b[^>]*name="type"[^>]*>(.*?)<\/select>/s)?.[1] ?? "";
const [allTypes, ...categories] = [...typeOptions.matchAll(/<option\b[^>]*>(.*?)<\/option>/gs)]
  .map(([, label]) => label);
assert.equal(allTypes, "Все категории");
assert.ok(categories.length > 1);
assert.deepEqual(categories, [...categories].sort((first, second) => first.localeCompare(second, "ru-RU")));
const cardIds = html => [...html.matchAll(/<article class="brand-product-card(?: brand-editorial-card)?" id="([^"]+)"/g)].map(([, id]) => id);
const firstCards = cardIds(fuga);
assert.equal(firstCards.length, 9);
assert.equal(firstCards[8], "product-25619");
assert.match(fuga, /<article class="brand-product-card brand-editorial-card" id="product-25619"/);
assert.match(fuga, /<a\b[^>]*href="\/catalog\/brands\/fuga\?page=2"[^>]*>Показать ещё<\/a>/);
const secondPage = await page(`${fugaPath}?page=2`,
  `rel="canonical" href="https://roomdesign.com.ru${fugaPath}?page=2"`);
const secondCards = cardIds(secondPage);
assert.equal(secondCards.length, 9);
assert.ok(secondCards.every(id => !firstCards.includes(id)));
const secondChunk = await request(`${fugaPath}/items?page=2`);
assert.equal(secondChunk.status, 200);
assert.deepEqual((await secondChunk.json()).products.map(product => `product-${encodeURIComponent(product.id)}`), secondCards);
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
assert.ok(mikel.includes('<a class="public-product-brand-link" href="/catalog/brands/fuga">FUGA</a>'), mikelPath);
assertFactoryPhotosBelowSlider(mikel, mikelPath);
await page("/catalog/products/norrmobler/29335", "FUG00279", "Есть у поставщика");
await page("/catalog/products/norrmobler/22052", "FUG00032", "Кресло полностью изготовлено вручную.");

const moriaPath = "/catalog/products/norrmobler/25619";
const wood = await page(`${moriaPath}?variant=FSHMA01-wood`, "FUG00051", "850 × 500 × 410 мм", "Не указано поставщиком");
const marble = await page(moriaPath, "FUG00051", "1800 × 750 × 310 мм", "Мрамор Aura");
function retailPrice(html, product = "FUGA") {
  const amount = /<strong>([\d\s]+) ₽<\/strong>/.exec(html)?.[1];
  assert.ok(amount, `${product} retail price must be calculated`);
  return Number(amount.replace(/\s/g, ""));
}
assert.ok(retailPrice(marble) > retailPrice(wood));
const moriaList = await request(`${fugaPath}/items?q=FUG00051`);
assert.equal(moriaList.status, 200);
const [moriaTile] = (await moriaList.json()).products;
assert.equal(moriaTile.article, "FUG00051");
assert.equal(Number(moriaTile.price.replace(/\D/g, "")), retailPrice(marble));

assert.equal((await request("/catalog/products/norrmobler/nonexistent-release-check")).status, 404);
await page("/sitemap.xml", "https://roomdesign.com.ru/catalog/brands/fuga", `https://roomdesign.com.ru${mikelPath}`);

const photo = await request("/catalog-brand-photos/fuga/mikel-armchair-1.webp", { method: "HEAD" });
assert.equal(photo.status, 200, "FUGA gallery asset");
assert.match(photo.headers.get("content-type") || "", /^image\/webp/i);

const nightstand = "/catalog/products/norrmobler/21808";
const riviera = await page(nightstand, "FUG00002", "2000000078212/main/1.JPG", "Мрамор Riviera", "620 × 480 × 550 мм");
const nightstandWood = await page(`${nightstand}?variant=FKDMS01-wood`, "FUG00261", "2000000160177/main/1.JPG", "/in-my-room/index.html?source=norrmobler&amp;product=32096", "520 × 480 × 550 мм", "О фабрике");
assert.ok(retailPrice(riviera) > retailPrice(nightstandWood));
const oldNightstand = await request("/catalog/products/norrmobler/32096", { redirect: "manual" });
assert.equal(oldNightstand.status, 308);
assert.equal(new URL(oldNightstand.headers.get("location"), base).pathname, nightstand);
assert.equal(new URL(oldNightstand.headers.get("location"), base).searchParams.get("variant"), "FKDMS01-wood");

const lumenBrand = "/catalog/brands/lumen-center";
const lumen = await page(lumenBrand, "Lumen Center", "Торшеры", "Настольные светильники", "Показать ещё");
assert.equal(cardIds(lumen).length, 9);
await page(`${lumenBrand}?tab=about`, "Санто-Стефано-Тичино", "Коллекции Lumen Center", "Каталоги и документы");
const washingtonPath = "/catalog/products/lumen-center/washington";
const washington = await page(washingtonPath, "WASH102L", "510 × 390 × 390 мм", "900 лм", "Жан-Мишель Вильмотт", "О фабрике", "Есть у поставщика", "Запросить");
assert.ok(retailPrice(washington, "Lumen Center") > 0);
assert.match(washington, /<h2>О светильнике<\/h2><p>В 1983 году французский архитектор Жан-Мишель Вильмотт/);
const torcherePath = "/catalog/products/lumen-center/torchere";
assertFactoryPhotosBelowSlider(await page(torcherePath), torcherePath);
await page("/catalog/products/lumen-center/bell", "<h2>О комплектующей</h2>", "TORBE105P");
const astolfo = await page("/catalog/products/lumen-center/astolfo", "Инструкция по монтажу", "ASTOLFO-1.pdf");
assert.match(astolfo, /<dt>Дизайнер<\/dt><dd><a[^>]*>[^<]+<\/a><\/dd><\/div><div><dt>Инструкции<\/dt><dd><a[^>]*href="[^"]*ASTOLFO-1\.pdf"[^>]*>Инструкция по монтажу<\/a>/);
const diane = await page("/catalog/products/lumen-center/diane", "DIA102");
for (const product of [astolfo, diane]) {
  assert.ok(!product.includes("Общий каталог производителя") && !product.includes("Документы производителя"));
}
assert.ok(!diane.includes("<dt>Инструкции</dt>"));
await page("/catalog/brands/lumen-center/designers/jean-michel-wilmotte", "Жан-Мишель Вильмотт", washingtonPath);
const designers = await page("/designers", "Дизайнеры Room Design", "Жан-Мишель Вильмотт");
assert.ok(!designers.includes('href="/catalog/brands/lumen-center/designers/lci-lab"'));
await page("/designers?q=Wilmotte", "Жан-Мишель Вильмотт");
await page("/catalog/products/lumen-center/chiocciola-09", "Другие модели коллекции");
await page("/sitemap.xml", `https://roomdesign.com.ru${lumenBrand}`, `https://roomdesign.com.ru${washingtonPath}`);

const lumenPhoto = await request("/catalog-brand-photos/lumen-center/swan-wall/main.webp", { method: "HEAD" });
assert.equal(lumenPhoto.status, 200, "Lumen Center product image");
assert.match(lumenPhoto.headers.get("content-type") || "", /^image\/webp/i);

const laudarteBrand = "/catalog/brands/laudarte";
const laudarte = await page(laudarteBrand, "Laudarte", "С 1992 года", "Подвесные светильники", "Показать ещё");
assert.equal(cardIds(laudarte).length, 9);
await page("/catalog/brands?category=furniture", `href="${laudarteBrand}"`);
await page(`${laudarteBrand}?tab=about`, "За что здесь платят", 'href="/catalog/products/laudarte/arta"');
const memoryPath = "/catalog/products/laudarte/memory";
const memoryLargeSku = "memory-memory-d-60";
const memory = await page(memoryPath, "Ø 450", "1220 лм", "Есть у поставщика", "Запросить",
  "Технический паспорт производителя", "Бриан Расмуссен", "Примерить в интерьере");
assertFactoryPhotosBelowSlider(memory, memoryPath);
const memoryLarge = await page(`${memoryPath}?variant=${memoryLargeSku}`, "Ø 600", "1550 лм", `/in-my-room/index.html?source=laudarte&amp;product=memory&amp;variant=${memoryLargeSku}`);
assert.ok(retailPrice(memoryLarge, "Laudarte") > retailPrice(memory, "Laudarte"));
const memorySelection = await request(`/api/catalog?scope=furniture&ids=laudarte%3Amemory&variant=${memoryLargeSku}`);
assert.equal(memorySelection.status, 200);
const [memorySelected] = (await memorySelection.json()).products;
assert.equal(memorySelected.price, retailPrice(memoryLarge, "Laudarte"));
assert.equal(memorySelected.widthMm, 600);
const rasmussenPath = "/catalog/brands/lumen-center/designers/brian-rasmussen";
await page(rasmussenPath, "Бриан Расмуссен", 'href="https://www.laudarteitalia.com/en/product/memory/"', memoryPath,
  "/catalog/products/lumen-center/tob-line", "/catalog/products/lumen-center/tob-stripes", "/catalog/products/lumen-center/tob-twist");
await page("/designers", "Ольга Подольская", "Франко Марабелли",
  "Джованни Мария Малерба ди Буска", "Mingotti e Giordano Architetti");
const olgaPath = `${laudarteBrand}/designers/olga-podolskaya`;
await page(olgaPath, "Ольга Подольская", "/catalog/products/laudarte/lumiere", "/catalog/products/laudarte/candy");
await page("/catalog/products/laudarte/lumiere", olgaPath, "Ольга Подольская");
await page("/catalog/products/laudarte/draconis-ii?finishes=metal%3D24k-gold",
  "Фабричные отделки", "Увеличить образец", "24K Gold", "Цена по запросу");
assert.ok(retailPrice(await page("/catalog/products/laudarte/oberon-lilac", "Oberon Lilac"), "Laudarte") > 0);
assert.equal((await request("/catalog/products/laudarte/oberon")).status, 404, "Oberon duplicate");
await page("/sitemap.xml", `https://roomdesign.com.ru${laudarteBrand}`, `https://roomdesign.com.ru${memoryPath}`);
const memoryPhoto = await request("/catalog-brand-photos/laudarte/memory/main.webp", { method: "HEAD" });
assert.equal(memoryPhoto.status, 200, "Laudarte product image");
assert.match(memoryPhoto.headers.get("content-type") || "", /^image\/webp/i);

const unitedBrand = "/catalog/brands/united-alabaster";
const unitedProduct = "/catalog/products/united-alabaster/";
await page("/catalog/brands?category=furniture", `href="${unitedBrand}"`);
assert.equal(cardIds(await page(unitedBrand, "United Alabaster", "Показать ещё")).length, 9);
await page(`${unitedBrand}?tab=about`, "Фабрика света", "Свет, который рисует камень", "С 1969 года",
  "Panels · проект на заказ", "Wavy Desk · проект на заказ", "Solaris · обзор коллекции");
await page(`${unitedBrand}?type=light-wall`, "<strong>13</strong> из 58");
const capsaPath = unitedProduct + "capsa";
const capsa = await page(capsaPath, "<p>В Capsa особенно интересно то, что обычно скрывают");
assertFactoryPhotosBelowSlider(capsa, capsaPath);
const glans = await page(`${unitedProduct}wireless-glans`, "50-7030", "Заказать", "Примерить в интерьере", "Запросить");
assert.ok(retailPrice(glans, "United Alabaster") > 0);
const roller = await page(`${unitedProduct}roller-vertical?variant=20-8675%2F90&finishes=ceiling-base%3Dmatt-black-ral-9005`,
  "20-8675/90", "Matt black RAL 9005", "Цена выбранной отделки уточняется по заявке.", "finish-2.webp");
assert.ok(roller.includes("Цена по запросу"));
const halo = await page(`${unitedProduct}halo-with-pipe?variant=20-8930%2F76`, "20-8930/76", "UA_HaloWithPipe_76.pdf");
assert.ok(retailPrice(halo, "United Alabaster") > 0);
await page(`${unitedProduct}moon`, "UA_Moon.pdf");
const carlos = `${unitedBrand}/designers/carlos-salvador`;
await page(`${unitedProduct}capsa-ws`, carlos, "Карлос Сальвадор");
await page(carlos, `${unitedProduct}capsa-ws`);
assert.equal((await request(`${unitedProduct}polygonal-desk`)).status, 404, "United Alabaster project item");
await page("/sitemap.xml", `https://roomdesign.com.ru${unitedBrand}`, `https://roomdesign.com.ru${unitedProduct}wireless-glans`);
const newUnitedLights = [
  ["triangular-tube", "20-8999/3"],
  ["balloon", "20-8643"],
  ["meteorite-12", "20-8725/12"],
  ["glans-3", "20-8970/3"],
  ["glans-6", "20-8970/6"],
  ["oval-12", "20-8975/12"],
  ["tubular-bells-12", "20-8900/12"],
];
for (const [id, sku] of newUnitedLights) {
  const photoPath = `/catalog-brand-photos/united-alabaster/${id}/main.webp`;
  const productHtml = await page(`${unitedProduct}${id}`, sku, photoPath);
  assert.ok(retailPrice(productHtml, id) > 0);
  const asset = await request(photoPath, { method: "HEAD" });
  assert.equal(asset.status, 200, photoPath);
  assert.match(asset.headers.get("content-type") || "", /^image\/webp/i);
}
await page(`${unitedProduct}balloon`, "Цена и заявка относятся к одному светильнику.");
for (const route of ["triangular-tube?variant=20-8999%2F6", "rain-balls-9", "copper-6", "panels", "wavy-desk", "solaris"]) {
  assert.equal((await request(unitedProduct + route)).status, 404, route);
}
const refreshedCovers = [
  ["capsa", "20-8595"], ["signature", "20-8785"], ["marina", "20-8850"], ["bruma", "20-8860"],
  ["cala", "20-8855"], ["rain-balls-12", "20-8620/12"], ["moon-3", "20-8646/3"], ["copper-3", "20-8773/3"],
  ["oval", "20-8975/3"], ["tubular-bells", "20-8900/3"], ["capsa-ws", "10-8595"], ["ad-geo", "10-9671"],
  ["wireless-cala", "50-8850"],
];
for (const [id, sku] of refreshedCovers) {
  const cover = `/catalog-brand-photos/united-alabaster/${id}/main-factory.webp`;
  await page(unitedProduct + id, sku, `src="${cover}"`);
  const asset = await request(cover, { method: "HEAD" });
  assert.equal(asset.status, 200, cover);
  assert.match(asset.headers.get("content-type") || "", /^image\/webp/i);
}
await page(`${unitedProduct}glans-12`, "20-8970/12", "/catalog-brand-photos/united-alabaster/glans-12/main.webp");
console.log("UNITED_ALABASTER_RELEASE_SMOKE=PASSED");

const naturedesign = "/catalog/brands/naturedesign";
const carollo = `${naturedesign}/designers/gino-carollo`;
await page("/catalog/brands?category=furniture", `href="${naturedesign}"`);
await page(`${naturedesign}?tab=about`, "С 1963 года", "Материалы и проекты фабрики", "Ethereal Light", "Образцы отделок Origin");
await page("/designers?q=Gino%20Carollo", carollo, "Джино Каролло");
const natureProduct = "/catalog/products/naturedesign/";
await page(carollo, "Gino Carollo", "Портрет Джино Каролло", "data-monochrome", "Работы в каталоге Room Design",
  "https://www.ginocarollo.it/en/studio", natureProduct + "clover");
const lucatello = `${naturedesign}/designers/andrea-lucatello`;
await page(lucatello, "Андреа Лукателло", natureProduct + "x", natureProduct + "gemini");
assert.equal(cardIds(await page(naturedesign, "113", "Показать ещё")).length, 9);
assert.equal(cardIds(await page(`${naturedesign}?page=13`)).length, 5);
const cloverPath = natureProduct + "clover";
const clover = await page(cloverPath, "<p>В Clover Джино Каролло переносит рисунок");
assertFactoryPhotosBelowSlider(clover, cloverPath);
const stem = await page(natureProduct + "stem", "STVB", "Крепление ТВ", "Фотографии от Naturedesign",
  "/brands/naturedesign/products/stem/technical.pdf");
const stemTileResponse = await request(`${naturedesign}/items?q=Stem`);
assert.equal(stemTileResponse.status, 200);
const [stemTile] = (await stemTileResponse.json()).products;
assert.equal(stemTile.href, natureProduct + "stem");
assert.equal(Number(stemTile.price.replace(/\D/g, "")), retailPrice(stem, "Naturedesign"));
await page(natureProduct + "stem?variant=s1r", "S1R", "Цена по запросу");
await page("/sitemap.xml", `<loc>https://roomdesign.com.ru${naturedesign}</loc>`, `https://roomdesign.com.ru${natureProduct}stem`);
console.log("NATUREDESIGN_RELEASE_SMOKE=PASSED");

const giovannettiBrand = "/catalog/brands/giovannetti";
const anfibioPath = "/catalog/products/giovannetti/anfibio";
const anfibioVariant = "6-4-leather-mb";
await page(giovannettiBrand, "Товары Giovannetti Collezioni", anfibioPath);
const anfibio = await page(anfibioPath, "Диван Anfibio", "Фотографии от Giovannetti Collezioni");
assertFactoryPhotosBelowSlider(anfibio, anfibioPath);
const anfibioLeather = await page(`${anfibioPath}?variant=${anfibioVariant}`, "Категория обивки",
  "Кожа, категория MB", `/in-my-room/index.html?source=giovannetti&amp;product=anfibio&amp;variant=${anfibioVariant}`);
const anfibioPrice = retailPrice(anfibioLeather, "Giovannetti Anfibio leather");
assert.ok(anfibioPrice > retailPrice(anfibio, "Giovannetti Anfibio fabric"));
const giovannettiSelection = await request(`/api/catalog?scope=furniture&type=all&ids=giovannetti%3Aanfibio&variant=${anfibioVariant}`);
assert.equal(giovannettiSelection.status, 200);
const [anfibioSelected] = (await giovannettiSelection.json()).products;
assert.equal(anfibioSelected.price, anfibioPrice);
assert.equal(anfibioSelected.widthMm, 1900);
console.log("GIOVANNETTI_RELEASE_SMOKE=PASSED");

const copenhagenVase = "/catalog/products/101-copenhagen/guggenheim-vase";
const copenhagenFallback = "/catalog/products/101-copenhagen/curve-pendant-lamp?variant=231056";
for (const path of [copenhagenVase, copenhagenFallback]) {
  const html = await page(path, "Фотографии от 101 Copenhagen");
  assertFactoryPhotosBelowSlider(html, path);
  const galleryPhoto = html.split('id="factory-photos"')[1].match(/<img[^>]* src="([^"]+)"/)?.[1];
  assert.ok(galleryPhoto?.startsWith("/catalog-brand-photos/101-copenhagen/"), path);
  const galleryAsset = await request(galleryPhoto, { method: "HEAD" });
  assert.equal(galleryAsset.status, 200, path);
  assert.match(galleryAsset.headers.get("content-type") || "", /^image\/webp/i);
}
console.log("COPENHAGEN_GALLERIES_RELEASE_SMOKE=PASSED");

// Check the same public hostname on the isolated candidate and after switching live.
const collectionsOrigin = "https://roomdesign.com.ru";
const collectionsPath = "/catalog/collections";
function collectionRequest(path) {
  const url = new URL(path, base);
  if (url.origin === collectionsOrigin) return request(path, { redirect: "manual" });
  return new Promise((resolve, reject) => {
    getHttp(url, {
      headers: { Host: new URL(collectionsOrigin).host },
      signal: AbortSignal.timeout(30_000),
    }, response => {
      let html = "";
      response.setEncoding("utf8");
      response.on("data", chunk => { html += chunk; });
      response.on("error", reject);
      response.on("end", () => resolve({ status: response.statusCode, text: async () => html }));
    }).on("error", reject);
  });
}
async function collectionPage(path) {
  const response = await collectionRequest(path);
  assert.equal(response.status, 200, path);
  const html = await response.text();
  assert.ok(html.includes(`rel="canonical" href="${collectionsOrigin}${path}"`), path);
  assert.ok(!/<meta name="robots" content="[^"]*noindex/.test(html), `${path}: public page must be indexable`);
  return html;
}
const collectionPages = [
  ["italian-furniture", "Итальянская мебель", 7],
  ["italian-designer-lighting", "Итальянский дизайнерский свет", 6],
  ["italian-pendant-lights", "Итальянские подвесные светильники", 12],
  ["italian-dining-tables", "Итальянские обеденные столы", 12],
  ["modern-premium-sofas", "Современные премиальные диваны", 4],
  ["italian-dining-chairs", "Итальянские стулья для столовой", 14],
  ["italian-wall-lights", "Итальянские бра", 12],
];
const storefrontPath = "/api/catalog?scope=furniture&type=all&page=1&limit=24";
const storefrontResponse = await request(storefrontPath, { signal: AbortSignal.timeout(110_000) });
assert.equal(storefrontResponse.status, 200, storefrontPath);
const storefront = await storefrontResponse.json();
assert.equal(storefront.products.length, 24);
assert.deepEqual(storefront.unavailableSources, []);
for (const supplier of ["norrmobler", "leve-home"]) {
  assert.ok(storefront.brands.some(brand => brand.id === supplier && brand.available), supplier);
}
const norrPath = `${storefrontPath}&brands=norrmobler&sort=`;
const norr = await request(norrPath).then(async response => {
  assert.equal(response.status, 200, norrPath);
  return response.json();
});
assert.ok(norr.total > 0 && !norr.unavailableSources.includes("norrmobler"), norrPath);
assert.ok(norr.products.every(product => product.source === "norrmobler"), norrPath);
const liveNorrResponse = await request(`${norrPath}&covering=1`, { signal: AbortSignal.timeout(90_000) })
  .catch(() => undefined);
if (liveNorrResponse?.ok) {
  const liveNorr = await liveNorrResponse.json();
  if (!liveNorr.unavailableSources.includes("norrmobler")) {
    assert.equal(norr.total, liveNorr.total, "The snapshot must include the full NORR assortment");
  }
}
console.log(`CATALOG_NORR_TOTAL=${norr.total}`);
const catalogEntryResponse = await collectionRequest("/catalog");
assert.equal(catalogEntryResponse.status, 200, "/catalog");
const catalogEntry = await catalogEntryResponse.text();
assert.equal([...catalogEntry.matchAll(/<article class="room-catalog-card">/g)].length, 24);
assert.doesNotMatch(catalogEntry, /<div class="room-catalog-skeleton"/);
console.log("CATALOG_COMPLETE_SNAPSHOT_SMOKE=PASSED");
assert.match(catalogEntry, /<button class="room-catalog-sort-trigger"[^>]+aria-haspopup="menu"/);
await page("/catalog/products/naturedesign/convivium",
  '<a class="public-product-brand-link" href="/catalog/brands/naturedesign">Naturedesign</a>');
console.log("CATALOG_STOREFRONT_NAVIGATION_SMOKE=PASSED");
assert.equal([...catalogEntry.matchAll(/href="\/catalog\/collections"/g)].length, 1);
assert.match(catalogEntry, /<a class="room-catalog-home room-catalog-collections-link" href="\/catalog\/collections">Подборки<\/a>/);
assert.doesNotMatch(catalogEntry, /href="\/catalog\/collections\//);
const collectionDirectory = await collectionPage(collectionsPath);
const directoryCards = [...collectionDirectory.matchAll(/<article>([\s\S]*?)<\/article>/g)];
assert.equal(directoryCards.length, collectionPages.length);
for (const [, card] of directoryCards) {
  assert.equal([...card.matchAll(/<a\s/g)].length, 1, "The collection card has one link");
  assert.match(card, /^<a class="editorial-directory-card" href="\/catalog\/collections\/[a-z-]+"/);
  assert.ok(card.includes("Смотреть подборку"));
}
const collectionSitemap = await (await collectionRequest("/sitemap.xml")).text();
assert.ok(collectionSitemap.includes(`<loc>${collectionsOrigin}${collectionsPath}</loc>`));
for (const [slug, heading, count] of collectionPages) {
  const path = `${collectionsPath}/${slug}`;
  assert.ok(collectionDirectory.includes(`href="${path}"`), path);
  assert.ok(collectionSitemap.includes(`<loc>${collectionsOrigin}${path}</loc>`), path);
  const html = await collectionPage(path);
  assert.ok(html.includes(`<h1>${heading}</h1>`), path);
  assert.equal([...html.matchAll(/<article>/g)].length, count, path);
  if (slug === "italian-dining-chairs") assert.ok(html.includes('id="bar-seats"'), path);
}
const pendants = `${collectionsPath}/italian-pendant-lights`;
for (const [slug, source, id] of [
  ["italian-pendant-lights", "laudarte", "iperione"],
  ["italian-dining-tables", "naturedesign", "harvest-murano"],
]) {
  const batch = `${collectionsPath}/${slug}?page=2`;
  const product = `/catalog/products/${source}/${id}`;
  const fallback = `${batch}#product-${encodeURIComponent(`${source}:${id}`)}`;
  const link = `${product}?from=${encodeURIComponent(fallback)}`;
  assert.ok((await collectionPage(batch)).includes(`href="${link}"`), link);
  const response = await collectionRequest(link);
  assert.equal(response.status, 200, link);
  const html = await response.text();
  assert.ok(html.includes(`class="editorial-product-return" href="${fallback}"`), fallback);
  assert.ok(html.includes(`rel="canonical" href="${collectionsOrigin}${product}"`), product);
}
const finalPendantPage = await collectionPage(`${pendants}?page=5`);
assert.equal([...finalPendantPage.matchAll(/<article>/g)].length, 1);
assert.ok(finalPendantPage.includes(`href="${pendants}?page=4"`));
assert.ok(finalPendantPage.includes('href="/catalog/products/lumen-center/zero-s-m-l?from='));
assert.equal((await collectionRequest(`${pendants}?page=6`)).status, 404);
assert.doesNotMatch(collectionSitemap, /\/catalog\/collections[^<]*\?page=/);
console.log("EDITORIAL_COLLECTIONS_RELEASE_SMOKE=PASSED");

assert.equal((await request("/api/cabinet-order", { method: "HEAD" })).status, 204, "Order mail readiness");
console.log("PUBLIC_CATALOG_RELEASE_SMOKE=PASSED");
