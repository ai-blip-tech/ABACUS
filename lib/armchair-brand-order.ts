import { normalizeCatalogTypeText } from "./catalog-filter.ts";
import { publicFurnitureType } from "./public-furniture-taxonomy.ts";

type Product = Parameters<typeof publicFurnitureType>[0] & { brand: string; price: number };
type BrandQueue = { brand: string; positions: number[]; offset: number };
const maxConsecutive = 2;

export function mixArmchairBrands<T extends Product>(products: T[]) {
  const positions: number[] = [];
  const queues = new Map<string, BrandQueue>();
  for (const [index, product] of products.entries()) {
    if (publicFurnitureType(product) !== "armchair") continue;
    positions.push(index);
    const brand = normalizeCatalogTypeText(product.brand);
    const queue = queues.get(brand);
    if (queue) queue.positions.push(index);
    else queues.set(brand, { brand, positions: [index], offset: 0 });
  }
  if (queues.size <= 1 || positions.length <= maxConsecutive) return products;

  const ordered = products.slice();
  let previousBrand = "";
  let previousPosition = -2;
  let streak = 0;
  for (const [index, position] of positions.entries()) {
    if (position !== previousPosition + 1) streak = 0;
    const remaining = positions.length - index;
    let earliest: BrandQueue | undefined;
    let dominant: BrandQueue | undefined;
    for (const queue of queues.values()) {
      if (streak >= maxConsecutive && queue.brand === previousBrand) continue;
      if (!earliest || queue.positions[queue.offset] < earliest.positions[earliest.offset]) earliest = queue;
      const groupSize = queue.positions.length - queue.offset;
      // Use the dominant brand's slots before exhausting the brands that can break up its run.
      if (groupSize > maxConsecutive * (remaining - groupSize)) dominant = queue;
    }

    // Prefer a priced eligible card. The exception is when only an on-request card can break the run.
    const first = earliest ?? queues.get(previousBrand)!;
    const next = dominant && (products[first.positions[first.offset]].price <= 0 ||
      products[dominant.positions[dominant.offset]].price > 0) ? dominant : first;
    ordered[position] = products[next.positions[next.offset++]];
    if (next.offset === next.positions.length) queues.delete(next.brand);
    streak = next.brand === previousBrand ? streak + 1 : 1;
    previousBrand = next.brand;
    previousPosition = position;
  }
  return ordered;
}
