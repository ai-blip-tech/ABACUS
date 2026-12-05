import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { parseFurnitureCatalog } from "../lib/furniture-catalog.ts";
import { loadPublicFurnitureSnapshot, readPublicFurnitureFirstPage, startPublicFurnitureSnapshotRefresh } from "../lib/public-furniture-catalog-snapshot.ts";

function offer(id, price) {
  return `<yml_catalog><shop><offers><offer id="${id}" available="true">
    <name>Кресло</name><price>${price}</price><stock>1</stock>
    <picture>https://example.com/chair.webp</picture><param name="Бренд">NORR Mobler</param>
  </offer></offers></shop></yml_catalog>`;
}

test("serves the persisted storefront while feeds refresh, then keeps the failed supplier's products", async t => {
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
  const old = [
    ...parseFurnitureCatalog(offer("norr", 100), "norrmobler"),
    ...parseFurnitureCatalog(offer("leve", 200), "leve-home"),
  ];
  await writeFile(file, JSON.stringify({
    updatedAt: Date.now(), visibility: "false,false,false,false", products: old,
    unavailableSources: [], retainedSources: [],
  }));

  let release;
  const norr = new Promise(resolve => { release = resolve; });
  let attempts = 0;
  t.mock.method(globalThis, "fetch", async url => {
    attempts++;
    if (String(url) === "https://norrmobler.ru/yml.php") return norr;
    assert.equal(String(url), "https://rom-divan.ru/xml/leve.xml");
    return new Response("<html>Upstream returned no offers</html>");
  });

  startPublicFurnitureSnapshotRefresh();
  const waiting = await Promise.race([
    Promise.all([loadPublicFurnitureSnapshot(), loadPublicFurnitureSnapshot()]),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Catalog is waiting for the supplier")), 1000).unref()),
  ]);
  assert.deepEqual(waiting.map(snapshot => snapshot.products.map(product => product.price)), [[100, 200], [100, 200]]);
  assert.deepEqual((await readPublicFurnitureFirstPage()).products.map(product => product.price), [100, 200]);
  assert.equal(attempts, 2);

  release(new Response(offer("norr", 150)));
  let result;
  for (let attempt = 0; attempt < 50; attempt++) {
    result = JSON.parse(await readFile(file, "utf8"));
    if (result.retainedSources.includes("leve-home")) break;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  assert.deepEqual(result.products.map(product => product.price), [150, 200]);
  assert.deepEqual(result.retainedSources, ["leve-home"]);
  assert.deepEqual(result.unavailableSources, []);
  assert.deepEqual(result.firstPage.products.map(product => product.price), [150, 200]);
  assert.match((await loadPublicFurnitureSnapshot()).catalogNotice, /сохранённые данные/);
});
