import test from "node:test";
import assert from "node:assert/strict";
import { tileFormatKey } from "../lib/tile-format.ts";
import { blankDoc } from "../lib/measured-plan/measure-model.ts";
import { geometry, materialQuantity, metrics, suggestLayout } from "../lib/floor-2/model.ts";
import { tileCells } from "../lib/floor-2/tile-cells.ts";

test("porcelain format filters merge rotations without rounding different sizes", () => {
  for (const [a, b] of [
    [75, 300],
    [100, 305],
    [600, 1200],
    [1200, 2800],
    [600, 600],
    [75.5, 300],
  ]) {
    assert.equal(tileFormatKey(a + "x" + b), tileFormatKey(b + " × " + a));
    assert.notEqual(tileFormatKey(a + "x" + b), tileFormatKey(a + "x" + (b + 1)));
  }
});

test("a third area obscures only the covered parts of all earlier layers", () => {
  const plan = blankDoc({
    name: "floor",
    mime: "",
    hash: "",
    width: 1,
    height: 1,
    page: 1,
    pages: 1,
    method: "manual",
    image: "",
    words: [],
    pixelScale: 1,
  });
  const rect = (x, y, w, h) => [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ];
  plan.floor = rect(0, 0, 3000, 2000);
  const area = (id, polygon) => ({
    id,
    polygon,
    material: "tile",
    layout: null,
    scheme: "straight",
    origin: [0, 0],
    tile: { id, name: id, widthMm: 998, heightMm: 998, jointMm: 2 },
  });
  const first = area("first", plan.floor),
    second = area("second", rect(2000, 0, 1000, 1000)),
    third = area("third", rect(0, 0, 1000, 1000));
  plan.floorRegions = [first, second];
  function check(r, area, count, cut = 0) {
    assert.equal(geometry(plan, r).squareMetres, area);
    const q = materialQuantity(plan, r);
    assert.equal(q.count, count);
    assert.equal(q.cut, cut);
    assert.equal(tileCells(plan, r).length, count);
    assert.equal(metrics(plan).overlap, 0);
    assert.equal(metrics(plan).covered, 6);
  }
  check(first, 5, 5);
  plan.floorRegions.push(third);
  check(first, 4, 4);
  check(second, 1, 1);
  check(third, 1, 1);
  assert.equal(materialQuantity(plan, suggestLayout(plan, first)).count, 4);
  third.polygon = rect(0, 0, 1500, 1000);
  check(first, 3.5, 4, 1);
  third.polygon = rect(0, 0, 3000, 1000);
  check(first, 3, 3);
  check(second, 0, 0);
  third.polygon = plan.floor;
  check(first, 0, 0);
  plan.floorRegions.pop();
  check(first, 5, 5);
});
