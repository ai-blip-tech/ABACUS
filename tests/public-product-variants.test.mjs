import assert from "node:assert/strict";
import test from "node:test";
import { catalogFactoryBaseSelection, catalogFactoryVariant, publicProductVariants } from "../lib/public-product-variants.ts";
import { rublesWithCurrencyMarkup } from "../lib/catalog-currency.ts";

const product = (sourceId, article, color, widthMm, overrides = {}) => ({
  source: "norrmobler", brand: "FUGA", sourceId, article,
  material: "Ткань", color, widthMm, depthMm: 800, heightMm: 750, ...overrides,
});

test("a single article exposes its supplier finish and size without alternatives", () => {
  const item = product("42", "FUG42", "коричневый", 650);
  const variants = publicProductVariants(item, [item]);
  assert.equal(variants.current.finish, "Ткань · коричневый");
  assert.equal(variants.current.dimensions, "650 × 800 × 750 мм");
  assert.equal(variants.finishes.length, 1);
  assert.equal(variants.sizes.length, 1);
  assert.equal(variants.current.swatch, undefined);
});

test("variant links select a real combination and prefer to keep the other selected option", () => {
  const smallBrown = product("1", "FUG01", "коричневый", 650);
  const largeBrown = product("2", "FUG02", "коричневый", 750);
  const largeBlue = product("3", "FUG03", "синий", 750);
  const smallBlue = product("4", "FUG04", "синий", 650);
  const largeBeige = product("5", "FUG05", "бежевый", 750);
  const otherBrand = product("6", "OTHER", "зелёный", 900, { brand: "Другой бренд" });
  const catalog = [smallBrown, largeBrown, largeBlue, smallBlue, largeBeige, otherBrand];
  const group = {
    source: "norrmobler", brand: "FUGA",
    members: [
      { id: "1", article: "FUG01", finish: { label: "Коричневый", collection: "Eloa", swatch: "#5a4538", priceCategory: "B" } },
      { id: "2", article: "FUG02", finish: { label: "Коричневый", collection: "Eloa" } },
      { id: "3", article: "FUG03", finish: { label: "Синий", collection: "Eloa" } },
      { id: "4", article: "FUG04", finish: { label: "Синий", collection: "Eloa" } },
      { id: "5", article: "FUG05", finish: { label: "Бежевый", collection: "Fjord" } },
      { id: "6", article: "OTHER" },
      { id: "2", article: "FUG-WRONG" },
    ],
  };
  const variants = publicProductVariants(smallBrown, catalog, [group]);

  assert.equal(variants.current.swatch, "#5a4538");
  assert.equal(variants.current.priceCategory, "B");
  assert.deepEqual(variants.finishes.map(option => option.href), ["/catalog/products/norrmobler/1", "/catalog/products/norrmobler/4"]);
  assert.deepEqual(variants.sizes.map(option => option.href), ["/catalog/products/norrmobler/1", "/catalog/products/norrmobler/2"]);
  assert.equal(variants.collections.find(option => option.collection === "Fjord").href, "/catalog/products/norrmobler/5");
});

test("FUGA factory prices use the exact SKU and recalculate for size and finish", () => {
  const grando = product("27191", "FUG00177", "", 2200, { depthMm: 1100, material: "" });
  const wood = catalogFactoryVariant(grando, "FMSGR02-wood");
  const marble = catalogFactoryVariant(grando, "FMSGR12-marble-aura");
  assert.equal(wood.dimensions, "1800 × 1000 × 750 мм");
  assert.equal(marble.dimensions, wood.dimensions);
  assert.equal(wood.finish, "Дерево");
  assert.equal(marble.finish, "Мрамор Aura");
  assert.equal(rublesWithCurrencyMarkup(10100, 90.2948, 2.5), 23939);
  assert.equal(catalogFactoryBaseSelection(grando), "FMSGR09-wood");
  assert.equal(catalogFactoryVariant({ ...grando, sourceId: "unrelated" }, wood.id), undefined);
  assert.equal(catalogFactoryVariant(grando, "TYMSD26-porcelain-vitali"), undefined);

  const { current, sizes, allFinishes } = publicProductVariants(grando, [grando], undefined, marble.id);
  assert.equal(current.finish, "Мрамор Aura");
  assert.match(allFinishes.find(option => option.finish === "Дерево").href, /variant=FMSGR02-wood$/);
  assert.match(sizes.find(option => option.dimensions === "2000 × 1000 × 750 мм").href, /variant=FMSGR13-marble-aura$/);
});

test("FUGA leaves unconfirmed and deferred configurations at the catalog price", () => {
  const mest = product("26096", "FUG00143", "", 1650);
  const sofa = product("34831", "FUG00042", "", 780);
  assert.equal(catalogFactoryBaseSelection(mest), undefined); // Glass-front marble entry has no price in the PDF.
  assert.equal(catalogFactoryVariant(mest, "TYMSD26-porcelain-vitali").dimensions, "2200 × — × — мм");
  assert.equal(catalogFactoryVariant(mest, "TYMSD22-porcelain-vitali"), undefined); // Different doors.
  assert.equal(catalogFactoryBaseSelection(sofa), undefined);
  assert.equal(publicProductVariants(sofa, [sofa]).sizes.length, 1);
});
