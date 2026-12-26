import { normalizeCatalogTypeText } from "./catalog-filter.ts";

type Product = { brand: string; price: number };
type BrandQueue = { brand: string; positions: number[]; offset: number };

export function mixCatalogBrands<T extends Product>(products: T[], preserveSort = false): T[] {
  const queues = new Map<string, BrandQueue>();
  for (const [position, product] of products.entries()) {
    const brand = normalizeCatalogTypeText(product.brand);
    const queue = queues.get(brand);
    if (queue) queue.positions.push(position);
    else queues.set(brand, { brand, positions: [position], offset: 0 });
  }
  if (queues.size < 2) return products;

  const ordered: T[] = [];
  let previousBrand: string | undefined;
  let consecutive = 0;

  // Keep the full filtered result ordered before the caller slices it into pages.
  while (queues.size > 1) {
    let selected: BrandQueue | undefined;
    let selectedPosition = -1;
    for (const queue of queues.values()) {
      if (consecutive >= 2 && queue.brand === previousBrand) continue;
      const position = queue.positions[queue.offset];
      const priced = products[position].price > 0;
      const selectedPriced = selectedPosition >= 0 && products[selectedPosition].price > 0;
      if (!selected || (priced && !selectedPriced) || (preserveSort && priced === selectedPriced && position < selectedPosition)) {
        selected = queue;
        selectedPosition = position;
      }
    }
    if (!selected) break;
    ordered.push(products[selectedPosition]);
    selected.offset++;
    consecutive = selected.brand === previousBrand ? consecutive + 1 : 1;
    previousBrand = selected.brand;

    if (selected.offset === selected.positions.length) queues.delete(selected.brand);
    else if (consecutive === 2 && !preserveSort) {
      queues.delete(selected.brand);
      queues.set(selected.brand, selected);
    }
  }

  for (const queue of queues.values()) {
    for (let offset = queue.offset; offset < queue.positions.length; offset++) {
      ordered.push(products[queue.positions[offset]]);
    }
  }
  return ordered;
}
