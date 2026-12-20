import assert from "node:assert/strict";
import test from "node:test";
import { existsSync } from "node:fs";
import { bmHomeLogo, normalizeCarpetProduct } from "../lib/bm-home.ts";
import { parseFurnitureCatalog } from "../lib/furniture-catalog.ts";
import { publicBrandHref } from "../lib/public-catalog.ts";
import { buildProposalProducts } from "../lib/commercial-proposal.ts";

test("BM Home preserves NORR rug identifiers, prices and legacy links", () => {
  for (const brand of ["NORR Carpets", "Nor Carpets", "BM Home"]) {
    const [rug] = parseFurnitureCatalog(`<shop><offers><offer id="10004"><name>Ковёр</name>
      <picture>https://example.org/rug.jpg</picture><price>126000</price>
      <param name="Бренд">${brand}</param><param name="Производитель">${brand}</param>
      <param name="Каталог">NORR_CARPETS</param></offer></offers></shop>`, "norrmobler");
    assert.equal(rug.sourceId, "10004");
    assert.equal(rug.price, 126000);
    assert.equal(rug.brand, "BM Home");
    assert.equal(rug.manufacturer, "BM Home");
    assert.ok(rug.parameters.every(param => param.value === "BM Home"));
    assert.equal(publicBrandHref(brand), "/catalog/brands/bm-home");
    assert.equal(normalizeCarpetProduct({...rug, brand}).brand, "BM Home");
  }
  assert.ok(existsSync("public" + bmHomeLogo));
});

test("saved rug selections and overrides resolve to BM Home in proposals", () => {
  for (const extra of [{}, { referenceBrand: "NORR Carpets" }, {proposalOverride: {brand: "NORR CARPETS"}}]) {
    const [rug] = buildProposalProducts([{id: "1", name: "Ковёр", referenceImage: "/rug.jpg", ...extra}]);
    assert.equal(rug.brand, "BM Home");
  }
});
