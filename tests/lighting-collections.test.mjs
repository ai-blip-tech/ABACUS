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
  for (const [brand, families] of Object.entries(collections)) {
    for (const item of families) {
      const id = brand + ":" + item.id;
      const credits = lightingCredits(id);
      if (!credits.length) uncredited.push(id);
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
