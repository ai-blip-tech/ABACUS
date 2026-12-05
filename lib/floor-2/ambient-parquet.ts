import type { CoverProduct } from './model';

const parquetId = 'WoodFloor042';
const repeat = { widthMm: 1300, heightMm: 650 };

export const ambientParquetPreview = `preview/${parquetId}.jpg`;

// Existing plans may still request the color image of a previously available material.
const retiredParquetIds = new Set([
  'WoodFloor032', 'WoodFloor033', 'WoodFloor034', 'WoodFloor035', 'WoodFloor036',
  'WoodFloor037', 'WoodFloor038', 'WoodFloor039', 'WoodFloor041', 'WoodFloor043',
  'WoodFloor047', 'WoodFloor048', 'WoodFloor050', 'WoodFloor051', 'WoodFloor052',
  'WoodFloor054', 'WoodFloor055', 'WoodFloor058', 'WoodFloor060',
]);

export function hasAmbientParquetPreview(id: string, map: string) {
  return map === 'Color' && (id === parquetId || retiredParquetIds.has(id));
}

export function isSelectableFloorCovering(product: Pick<CoverProduct, 'category' | 'id'>) {
  return product.category === 'tile' || product.id === parquetId;
}

export const ambientParquet: CoverProduct[] = [{
  id: parquetId,
  variantId: '4K-JPG',
  externalId: parquetId,
  partner: 'ambientCG · CC0',
  category: 'parquet',
  brand: 'ambientCG',
  name: 'Паркет',
  article: parquetId,
  image: `/api/floor-parquet/${parquetId}/Color`,
  url: `https://ambientcg.com/a/${parquetId}`,
  ...repeat,
  repeat,
  schemes: ['straight'],
}];
