import block from "../lib/lighting-block-models.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import collections from "../lib/lighting-collections.json" with { type: "json" };
import registry from "../lib/lighting-photo-sources.json" with { type: "json" };
import { lightingPriceOnRequest } from "../lib/lighting-brands.ts";
import { lightingFurnitureProduct, isCollectionImage } from "../lib/lumen-center-catalog.ts";

for (const [source, count, variants] of [["flos",116,503],["artemide",227,1573],["vibia",76,641]]) {
  test(source + " lighting catalog, choices and local media", () => {
    const items = collections[source];
    assert.equal(items.length, count);
    assert.equal(new Set(items.map(item => item.id)).size, count);
    assert.equal(items.flatMap(item => item.variants).length, variants);
    for (const item of items) {
      const product = lightingFurnitureProduct(item, 0, source, source);
      assert.ok(lightingPriceOnRequest(source, product.price));
      assert.equal(lightingPriceOnRequest(source, 100), false);
      assert.notEqual(product.article, "NEW*");
      assert.equal(new Set(item.variants.map(v => v.sku)).size, item.variants.length);
      for (const path of [item.image, ...item.mainPhotos, ...item.photos, ...item.variants.map(v => v.image).filter(Boolean), ...item.variants.flatMap(v => v.photos ?? [])]) {
        assert.ok(isCollectionImage(path) && registry[path] && existsSync("public" + path), path);
      }
    }
  });
}
test("other brands retain their price fallback", () => assert.equal(lightingPriceOnRequest("laudarte",0),false));

import { lumenProductVariants } from "../lib/public-product-variants.ts";
test("each Vibia family has one selectable card and preserves every base code", () => {
  const families = collections.vibia;
  assert.equal(new Set(families.map(item => item.collection)).size, families.length);
  for (const family of families) {
    assert.equal(family.model, family.collection);
    const product = lightingFurnitureProduct(family, 0, "vibia", "Vibia");
    for (const option of family.variants) {
      const { current, configurations } = lumenProductVariants(product, family, option.sku);
      assert.equal(configurations.length, family.variants.length);
      assert.equal(current.article, option.sku);
      assert.ok(current.finish.startsWith(family.model + " " + option.sku));
      assert.ok(option.image && option.official.startsWith("https://vibia.com/"));
    }
  }
});

import { lightingDesigners, lightingCredits, lightingDesignerProfile } from "../lib/lighting-designers.ts";
import portraits from "../lib/lighting-portrait-sources.json" with { type: "json" };

test("selected lamp dimensions are separate from the configuration axis", () => {
  for (const family of Object.values(collections).flat()) {
    for (const variant of family.variants) {
      const sizes = variant.specs.filter(spec => spec.name === "Размеры");
      assert.equal(sizes.length, 1, variant.sku);
      assert.match(sizes[0].value, /\d мм/, variant.sku);
      assert.equal(variant.size, "");
    }
  }
  const pro = collections.vibia.find(item => item.id === "pro");
  assert.deepEqual(["7000", "7010"].map(code => pro.variants.find(v => v.sku === code).specs[0].value), ["Ø 70 мм", "Ø 90 мм"]);
  for (const variant of collections.flos.find(item => item.model === "Relay").variants) {
    assert.equal(variant.dimensionsMm.height, 1681);
    assert.ok(variant.technicalDrawing.includes(variant.sku.toLowerCase()));
  }
});

test("designer links resolve, including shared credit and monochrome portraits", () => {
  const linked = new Set();
  const uncredited = [];
  for (const [brand, families] of Object.entries({ ...collections, ...block })) {
    for (const item of families) {
      const id = brand + ":" + item.id;
      const credits = lightingCredits(id);
      if (!credits.length && !Object.hasOwn(block, brand)) uncredited.push(id);
      for (const credit of credits) {
        assert.equal(lightingDesignerProfile(brand, credit.href.split("/").at(-1))?.href, credit.href);
        linked.add(credit.href);
      }
    }
  }
  assert.deepEqual(uncredited.sort(), ["vibia:circle", "vibia:line"]);
  assert.equal(lightingCredits("flos:arco-272").length, 2);
  assert.equal(linked.size, lightingDesigners.length);
  for (const { image } of lightingDesigners) {
    if (!image) continue;
    assert.ok(image.monochrome && portraits[image.src] && existsSync("public" + image.src));
  }
});

import blockPhotos from "../lib/lighting-block-sources.json" with { type: "json" };
import blockProfiles from "../lib/lighting-block-profiles.json" with { type: "json" };
import { lightingBlock } from "../lib/lighting-brands.ts";
import { publicBrandSlug } from "../lib/public-catalog.ts";

test("lighting block 01 links every brand, selection and photograph", () => {
  assert.equal(Object.keys(lightingBlock).length, 10);
  for (const [key, { label, logo }] of Object.entries(lightingBlock)) {
    const profile = blockProfiles[key];
    assert.equal(publicBrandSlug(label), key);
    assert.ok(existsSync("public" + logo), logo);
    const ids = new Set(block[key].map(model => key + ":" + model.id));
    assert.equal(ids.size, block[key].length);
    assert.ok(ids.size && profile.featuredSourceIds.every(id => ids.has(id)));
    const images = new Set([profile.hero.src, profile.aboutImage.src, ...profile.gallery.map(item => item.src)]);
    for (const item of block[key]) {
      const product = lightingFurnitureProduct(item, 0, key, label);
      assert.ok(lightingPriceOnRequest(key, product.price));
      assert.match(item.id, /^[a-z0-9-]+$/);
      assert.ok(item.variants.length);
      assert.equal(new Set(item.variants.map(v => v.sku)).size, item.variants.length);
      for (const photo of [item.image, ...item.mainPhotos, ...item.photos, ...item.drawings ?? []]) images.add(photo);
      for (const variant of item.variants) {
        assert.ok(variant.sku && variant.finish && variant.official.startsWith("https://"), item.id);
        assert.ok(!item.drawings?.includes(variant.image));
        for (const photo of [variant.image, ...variant.mainPhotos ?? [], ...variant.photos ?? []]) images.add(photo);
      }
    }
    for (const path of images) {
      assert.ok(isCollectionImage(path) && blockPhotos[path] && existsSync("public" + path), path);
    }
  }
});

import { matchesCatalogType } from "../lib/catalog-filter.ts";

test("101 Copenhagen keeps furniture, decor and lighting separate and resolves factory codes", () => {
  const models = block["101-copenhagen"];
  const codes = new Set();
  for (const item of models) {
    const product = lightingFurnitureProduct(item, 0, "101-copenhagen", "101 Copenhagen");
    const light = item.type !== "furniture" && item.type !== "decor";
    assert.equal(matchesCatalogType(product, "light", ""), light, item.id);
    assert.equal(matchesCatalogType(product, "decor", ""), item.type === "decor", item.id);
    if (!light) assert.ok(matchesCatalogType(product, item.catalogType, ""), item.id);
    for (const option of item.variants) {
      assert.ok(!codes.has(option.article), option.article);
      codes.add(option.article);
      if (item.type === "furniture") assert.ok(option.dimensionsMm);
    }
  }
  assert.equal(codes.size, 741);
  assert.equal(models.find(x => x.id === "bloom-vase").type, "decor");
  const toe = models.find(x => x.id === "toe-sofa");
  assert.equal(toe.catalogType, "sofa");
  assert.deepEqual(toe.variants.find(x => x.article === "263009").dimensionsMm,
    { width: 2160, depth: 980, height: 790 });
});

import { lightingCard, loadLightingBrand } from "../lib/lighting-source.ts";

test("And Costa groups sizes by shape and mounting and preserves previous links", async () => {
  const items = block["and-costa"];
  const listed = await loadLightingBrand("and-costa");
  assert.equal(listed.length, 58);
  const round = items.filter(item => item.model === "Daytona Round");
  assert.equal(round.length, 2);
  const pendant = round.find(item => item.type === "pendant");
  const sizes = ["600", "900", "1270", "1420", "1800", "2350"];
  assert.deepEqual(pendant.variants.map(v => v.finish), sizes.map(s => "S" + s));
  assert.deepEqual(round.find(x => x.type === "ceiling").variants.map(v => v.finish), sizes.map(s => "C" + s));
  const codes = new Set();
  for (const item of items) {
    for (const v of item.variants) {
      assert.ok(v.datasheet && v.image && v.official);
      assert.ok(v.technicalDrawing && existsSync("public" + v.technicalDrawing), v.sku);
      const dimensions = v.specs.filter(s => s.name === "Размеры");
      assert.equal(dimensions.length, 1, v.sku);
      assert.match(dimensions[0].value, /[0-9] мм/, v.sku);
      if (round.includes(item)) {
        const diameter = Number(v.finish.slice(1));
        assert.deepEqual(v.dimensionsMm, { width: diameter, depth: diameter, height: 25 });
        assert.equal(dimensions[0].value, `Ø ${diameter} × 25 мм`);
      }
      const card = await lightingCard("and-costa", v.legacyId ?? item.id, v.sku);
      assert.equal(card.sourceId, item.id);
      assert.equal(card.article, v.article);
      assert.equal(card.url, v.official);
      codes.add(v.article);
    }
  }
  assert.equal(codes.size, 407);
  assert.equal((await lightingCard("and-costa", "daytona-round-s1420")).article, pendant.variants[3].article);
});
