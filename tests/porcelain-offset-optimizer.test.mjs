import test from "node:test";
import assert from "node:assert/strict";
import { blankDoc } from "../lib/measured-plan/measure-model.ts";
import { tileCells } from "../lib/floor-2/tile-cells.ts";
import { suggestLayout, materialQuantity } from "../lib/floor-2/model.ts";

for (const rowOffset of [1 / 3, 1 / 2, 1 / 4]) {
  test("Offset grid matches visible tiles before and after optimization: " + rowOffset, () => {
    const d = blankDoc({
      name: "test",
      mime: "application/x-room-plan",
      hash: "test",
      width: 1,
      height: 1,
      page: 1,
      pages: 1,
      method: "manual",
      image: "",
      words: [],
      pixelScale: 1,
    });
    d.floor = [
      [-1000, -550],
      [2940, -550],
      [2940, 2400],
      [-1000, 2400],
    ];
    const r = {
      id: "floor_test",
      polygon: d.floor,
      material: "tile",
      layout: null,
      wood: "oak",
      tile: {
        id: "tile",
        name: "Tile",
        image: "/a.jpg",
        widthMm: 1200,
        heightMm: 600,
        jointMm: rowOffset === 1 / 4 ? 0.5 : 2,
        grout: "#ffffff",
      },
      scheme: "offset",
      rowOffset,
      origin: [450, 820],
      angle: rowOffset === 1 / 2 ? 90 : 0,
      holes: [
        [
          [200, 200],
          [500, 200],
          [500, 500],
          [200, 500],
        ],
      ],
    };
    d.floorRegions = [r];
    const optimized = suggestLayout(d, r);
    assert.equal(optimized.scheme, "offset");
    assert.equal(optimized.rowOffset, rowOffset);
    for (const region of [r, optimized]) {
      const count = tileCells(d, region).length;
      assert.ok(count > 0);
      assert.equal(materialQuantity(d, region).count, count);
    }
    assert.ok(materialQuantity(d, optimized).count < materialQuantity(d, r).count);
  });
}
