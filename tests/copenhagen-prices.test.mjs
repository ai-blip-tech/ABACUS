import assert from "node:assert/strict";
import test from "node:test";
import {copenhagenRubles} from "../lib/copenhagen-prices.ts";

test("101 Copenhagen uses 25% discount, 1.4 and 2 multipliers and one 5% FX markup", () => {
  assert.equal(copenhagenRubles(10000, 90), 19845);
  assert.equal(copenhagenRubles(2050, 90), 4068);
  assert.equal(copenhagenRubles(1000, 90), 1985);
});

test("101 Copenhagen does not invent prices without a positive quote and a price in cents", () => {
  for (const missing of [0, undefined, -1, NaN, "10000"]) assert.equal(copenhagenRubles(missing, 90), 0);
  assert.equal(copenhagenRubles(10000, undefined), 0);
});
