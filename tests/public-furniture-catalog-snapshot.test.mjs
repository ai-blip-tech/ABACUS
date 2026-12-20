import block from "../lib/lighting-block-models.json" with { type: "json" };
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { loadFurnitureCatalog, parseFurnitureCatalog } from "../lib/furniture-catalog.ts";
import { loadPublicFurnitureBrandProducts, loadPublicFurnitureSnapshot, readPublicFurnitureFirstPage, startPublicFurnitureSnapshotRefresh } from "../lib/public-furniture-catalog-snapshot.ts";

import { isLightingBrand } from "../lib/lighting-brands.ts";

const feedProducts = product => !isLightingBrand(product.source);

function offer(id, price) {
  return `<yml_catalog><shop><offers><offer id="${id}" available="true">
    <name>Кресло</name><price>${price}</price><stock>1</stock>
    <picture>https://example.com/chair.webp</picture><param name="Бренд">NORR Mobler</param>
  </offer></offers></shop></yml_catalog>`;
}

test("rejects an incomplete initial catalog, then retains NORR during a failed refresh", async t => {
  const dataDir = await mkdtemp(join(tmpdir(), "room-design-furniture-snapshot-"));
  t.after(() => rm(dataDir, { recursive: true, force: true }));
  const oldDataDir = process.env.ROOM_DESIGN_DATA_DIR;
  process.env.ROOM_DESIGN_DATA_DIR = dataDir;
  t.after(() => {
    if (oldDataDir === undefined) delete process.env.ROOM_DESIGN_DATA_DIR;
    else process.env.ROOM_DESIGN_DATA_DIR = oldDataDir;
  });
  await mkdir(join(dataDir, "storage"));
  const file = join(dataDir, "storage", "public-furniture-catalog-v1.json");
  const partial = JSON.stringify({
    updatedAt: Date.now(), visibility: "lighting-block-01-v4,false,false,false,false",
    products: parseFurnitureCatalog(offer("leve", 200), "leve-home"),
    unavailableSources: ["norrmobler"], retainedSources: [],
  });
  await writeFile(file, partial);

  let releaseNorr;
  let norr = () => { throw new Error("NORR timed out"); };
  let levePrice = 200;
  let now = Date.now();
  t.mock.method(Date, "now", () => now);
  let attempts = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.ok(options.signal instanceof AbortSignal);
    // The optional private price list triggers a separate exchange-rate refresh.
    if (url instanceof URL && url.origin === "https://www.cbr.ru" && url.pathname === "/scripts/XML_daily.asp") {
      return new Response(null, { status: 503 });
    }
    attempts++;
    if (String(url) === "https://norrmobler.ru/yml.php") return norr();
    assert.equal(String(url), "https://rom-divan.ru/xml/leve.xml");
    return new Response(offer("leve", levePrice).replace(/<\/?yml_catalog>/g, ""));
  });

  assert.equal(await readPublicFurnitureFirstPage(), undefined);
  await assert.rejects(loadPublicFurnitureSnapshot(), /No complete public catalog has been saved for norrmobler/);
  assert.equal(await readFile(file, "utf8"), partial);

  now += 5 * 60_000 + 1;
  norr = () => new Response(offer("norr", 100));
  assert.deepEqual((await loadPublicFurnitureSnapshot()).products.filter(feedProducts).map(product => product.price), [100, 200]);
  const full = JSON.parse(await readFile(file, "utf8"));
  assert.deepEqual(full.unavailableSources, []);
  const lightingIds = products => products.filter(product => isLightingBrand(product.source)).map(product => product.id).sort();
  assert.equal(lightingIds(full.products).length, 419 + Object.values(block).flat().length);

  const delayed = new Promise(resolve => { releaseNorr = resolve; });
  norr = () => delayed;
  levePrice = 250;
  startPublicFurnitureSnapshotRefresh();
  const waiting = await Promise.race([
    Promise.all([loadPublicFurnitureSnapshot(), loadPublicFurnitureSnapshot()]),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Catalog is waiting for the supplier")), 1000).unref()),
  ]);
  assert.deepEqual(waiting.map(snapshot => snapshot.products.filter(feedProducts).map(product => product.price)), [[100, 200], [100, 200]]);
  const brandProducts = await Promise.race([
    loadPublicFurnitureBrandProducts("leve-home"),
    new Promise((_, reject) => setTimeout(() => reject(new Error("The factory page is waiting for the supplier")), 1000).unref()),
  ]);
  assert.deepEqual(brandProducts.map(product => [product.source, product.price]), [["leve-home", 200]]);
  assert.deepEqual((await readPublicFurnitureFirstPage()).products.filter(feedProducts).map(product => product.price), [100, 200]);
  assert.equal(attempts, 6);

  const truncated = offer("unexpected-norr", 5).replace("</yml_catalog>", "");
  assert.equal(parseFurnitureCatalog(truncated, "norrmobler").length, 1);
  releaseNorr(new Response(truncated));
  let result;
  for (let attempt = 0; attempt < 50; attempt++) {
    result = JSON.parse(await readFile(file, "utf8"));
    if (result.retainedSources.includes("norrmobler")) break;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.deepEqual(result.products.filter(feedProducts).map(product => product.price), [100, 250]);
  assert.deepEqual(lightingIds(result.products), lightingIds(full.products));
  assert.deepEqual(result.retainedSources, ["norrmobler"]);
  assert.deepEqual(result.unavailableSources, []);
  assert.deepEqual(result.firstPage.products.filter(feedProducts).map(product => product.price), [100, 250]);
  assert.match((await loadPublicFurnitureSnapshot()).catalogNotice, /сохранённые данные/);
  assert.deepEqual((await loadPublicFurnitureBrandProducts("leve-home")).map(product => product.price), [250]);
  assert.deepEqual(await loadPublicFurnitureBrandProducts("unknown-brand"), []);

  now += 31 * 60_000;
  norr = () => { throw new Error("NORR timed out"); };
  levePrice = 275;
  const directory = await loadFurnitureCatalog();
  assert.deepEqual(directory.products.filter(feedProducts).map(product => product.price), [100, 275]);
  assert.deepEqual(directory.unavailableSources, []);
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")).products.filter(feedProducts).map(product => product.price), [100, 250]);
});
