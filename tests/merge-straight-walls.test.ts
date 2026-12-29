import test from "node:test";
import assert from "node:assert/strict";
import { fixtureDoc } from "../lib/measured-plan/measure-model.ts";
import { wallNumberMarks } from "../lib/measured-plan/wall-number-layout.ts";
const sample = () =>
  fixtureDoc({
    name: "test",
    mime: "image/png",
    hash: "test",
    width: 100,
    height: 100,
    page: 1,
    pages: 1,
    method: "prepared-user-bti",
    image: "",
    words: [],
    pixelScale: 1,
  });
import { mergeStraightWalls } from "../lib/measured-plan/merge-straight-walls.ts";
import { doorSymbol } from "../lib/measured-plan/measure-editing.ts";
import type { Point } from "../lib/measured-plan/measure-model.ts";

function rectangle() {
  const d = sample();
  const points: Point[] = [
    [2000, 0],
    [2000, 4960],
    [9010, 4960],
    [9010, -2040],
    [2000, -2040],
  ];
  d.floor = points.slice(1);
  d.walls = points.map((a, i) => ({
    ...d.walls[0],
    a,
    b: points[(i + 1) % 5],
    id: "wall_measure_" + i,
    thickness: 100,
  }));
  d.openings = [];
  return d;
}
test("starting mid-wall closes a rectangle with four interior labels, with or without a door", () => {
  const d = rectangle();
  const merged = mergeStraightWalls(d);
  assert.equal(merged.walls.length, 4);
  assert.deepEqual(merged.walls[0].a, [2000, -2040]);
  assert.equal(mergeStraightWalls(merged), merged);
  for (const i of [0, 4]) {
    const w = d.walls[i];
    for (const reverse of [false, true]) {
      if (reverse) [w.a, w.b] = [w.b, w.a];
      d.openings = [
        {
          wallId: w.id,
          kind: "door",
          offset: 1000,
          width: 800,
          height: 2100,
          confirmed: true,
          id: "door",
          sill: null,
        },
      ];
      const fixed = mergeStraightWalls(d);
      assert.equal(fixed.openings[0].wallId, fixed.walls[0].id);
      assert.deepEqual(doorSymbol(fixed.walls[0], fixed.openings[0]), doorSymbol(w, d.openings[0]));
      for (const { box } of wallNumberMarks(fixed, 133, true))
        assert.ok(box.left > 2000 && box.right < 9010 && box.top > -2040 && box.bottom < 4960);
    }
  }
});
test("preserves corners, thickness transitions and T junctions", () => {
  const d = rectangle();
  d.walls[4].thickness = 150;
  assert.equal(mergeStraightWalls(d), d);
  d.walls[4].thickness = 100;
  d.walls.push({ ...d.walls[0], b: [4000, 0] });
  assert.equal(mergeStraightWalls(d), d);
});
