import test from 'node:test';
import assert from 'node:assert/strict';
import { ambientParquet, hasAmbientParquetPreview, isSelectableFloorCovering } from '../lib/floor-2/ambient-parquet.ts';
import { assignProduct, materialQuantity, suggestLayout, validateExtraRegions } from '../lib/floor-2/model.ts';

test('only the temporary parquet is selectable, with its physical repeat', () => {
  const [product] = ambientParquet;
  assert.equal(ambientParquet.length, 1);
  assert.equal(product.id, 'WoodFloor042');
  assert.deepEqual(product.repeat, { widthMm: 1300, heightMm: 650 });
  assert.equal(product.image, '/api/floor-parquet/WoodFloor042/Color');
  assert.ok(!product.test);
  assert.deepEqual(product.schemes, ['straight']);
  assert.equal(hasAmbientParquetPreview('WoodFloor032', 'Color'), true);
  assert.equal(hasAmbientParquetPreview('WoodFloor032', 'NormalDX'), false);
  assert.equal(hasAmbientParquetPreview('WoodFloor999', 'Color'), false);
  assert.equal(isSelectableFloorCovering(product), true);
  assert.equal(isSelectableFloorCovering({ category: 'parquet', id: 'WoodFloor032' }), false);
  assert.equal(isSelectableFloorCovering({ category: 'tile', id: 'tile-1' }), true);
});

test('repeat textures preserve metre scale but never pretend repeats are purchasable boards', () => {
  const [product] = ambientParquet;
  const region = assignProduct({
    id: 'r', polygon: [[0, 0], [4000, 0], [4000, 3000], [0, 3000]], wood: 'oak', layout: null,
  }, product);
  const plan = { floorRegions: [region] };
  assert.deepEqual(region.product.repeat, product.repeat);
  assert.equal(materialQuantity(plan, region), null);
  assert.equal(suggestLayout(plan, region), region);
  validateExtraRegions([region]);
  assert.throws(() => validateExtraRegions([{ ...region, product: { ...product, repeat: { widthMm: NaN, heightMm: 100 } } }]));
});
