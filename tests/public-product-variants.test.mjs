import assert from "node:assert/strict";
import test from "node:test";
import { catalogFactoryBaseSelection, catalogFactoryVariant, lumenProductVariants, publicProductVariants } from "../lib/public-product-variants.ts";
import lumenProducts from "../lib/lumen-center-products.ts";
import { rublesWithCurrencyMarkup } from "../lib/catalog-currency.ts";
import { fugaCatalogMember, mergeFugaCatalogCards } from "../lib/fuga-catalog-groups.ts";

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

test("currency conversion retains all four decimal places of the United Alabaster multiplier", () => {
  const discountAndMarkup = 0.7 * 1.4 * 1.76;
  assert.equal(rublesWithCurrencyMarkup(399500, 89.9289, discountAndMarkup), 650645);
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

test("MEST shares a product page while its published finishes retain the exact article and size", () => {
  const marble = product("21808", "FUG00002", "коричневый", 620);
  const wood = product("32096", "FUG00261", "коричневый", 520);
  const products = [wood, marble];
  const variants = publicProductVariants(marble, products);
  assert.deepEqual(mergeFugaCatalogCards(products), [marble]);
  assert.deepEqual(mergeFugaCatalogCards([wood]), [wood]);
  assert.equal(fugaCatalogMember(products, wood), marble);
  assert.equal(fugaCatalogMember(products, marble, "FKDMS01-wood"), wood);
  assert.equal(fugaCatalogMember(products, marble, "FKDMS12-marble-aura"), undefined);
  assert.equal(variants.current.finish, "Мрамор Riviera");
  assert.equal(variants.current.dimensions, "620 × 480 × 550 мм");
  assert.match(variants.allFinishes.find(option => option.finish === "Дерево").href, /21808\?variant=FKDMS01-wood$/);
  assert.equal(publicProductVariants(marble, products, undefined, "FKDMS01-wood").current.dimensions, "520 × 480 × 550 мм");
  assert.equal(publicProductVariants(marble, products, undefined, "FKDMS02-wood").current.dimensions, "620 × 480 × 550 мм");
});

test("Lumen Center selectors preserve the other axes and expose disconnected combinations by exact SKU", () => {
  const item = lumenProducts.find(item => item.id === "outline");
  const base = product(item.id, item.variants[0].sku, "", null, { source: "lumen-center", brand: "Lumen Center" });
  const options = lumenProductVariants(base, item, "OUT172103");
  const whiteOnly = options.lights.find(option => option.article === "OUT172103W");
  const gold = options.finishes.find(option => option.finish === "Золото шампань · чёрный");
  assert.match(options.current.light, /белый \+ красный/);
  assert.equal(whiteOnly.finish, options.current.finish);
  assert.equal(whiteOnly.dimensions, options.current.dimensions);
  assert.ok(!whiteOnly.disabled);
  assert.ok(gold.disabled);
  assert.ok(options.configurations.some(option => option.article === "OUT177103W"));
  const specs = (sku) => item.variants.find(variant => variant.sku === sku).specs;
  assert.ok(specs("OUT172103").some(row => row.value === "Белый 12 Вт + красный 1 Вт"));
  assert.ok(specs("OUT172103W").some(row => row.value === "Белый 12 Вт"));
});

test("each enabled Lumen Center option changes only its own attribute", () => {
  for (const item of lumenProducts) {
    const base = product(item.id, item.variants[0].sku, "", null, { source: "lumen-center", brand: "Lumen Center" });
    for (const variant of item.variants) {
      const options = lumenProductVariants(base, item, variant.sku);
      assert.equal(options.current.article, variant.sku);
      assert.equal(options.configurations.length, item.variants.length);
      for (const [facet, otherAttributes] of [
        ["allFinishes", ["dimensions", "light"]],
        ["sizes", ["finishKey", "light"]],
        ["lights", ["dimensions", "finishKey"]],
      ]) {
        for (const option of options[facet].filter(option => !option.disabled)) {
          for (const attribute of otherAttributes) assert.equal(option[attribute], options.current[attribute], variant.sku);
        }
      }
    }
  }
});
