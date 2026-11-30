import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { fugaPriceProducts } from "./fuga-price-variants.ts";

type ProductIdentity = Pick<FurnitureCatalogProduct, "sourceId" | "brand" | "article"> & { source: string };

const groups = [
  ["FUG00002", "FUG00261"],
  ["FUG00038", "FUG00262"],
  ["FUG00106", "FUG00263"],
].map(articles => articles.map(article => {
  const [sourceId, , variant] = fugaPriceProducts[article];
  return { article, sourceId, variant };
}));

export function fugaCatalogGroup(product: ProductIdentity) {
  if (product.source !== "norrmobler" || product.brand !== "FUGA") return undefined;
  return groups.find(group => group.some(member => member.article === product.article && member.sourceId === product.sourceId));
}

export function fugaCatalogMember(products: FurnitureCatalogProduct[], product: ProductIdentity, variant?: string) {
  const group = fugaCatalogGroup(product);
  const member = variant === undefined ? group?.[0] : group?.find(item => item.variant === variant);
  return member && products.find(item => item.source === product.source && item.brand === product.brand &&
    item.sourceId === member.sourceId && item.article === member.article);
}

export function mergeFugaCatalogCards<T extends ProductIdentity>(products: T[]): T[] {
  const choices = new Map<string, T>();
  for (const product of products) {
    const group = fugaCatalogGroup(product);
    const key = group ? `fuga:${group[0].sourceId}` : `${product.source}:${product.sourceId}`;
    if (!choices.has(key) || product.sourceId === group?.[0].sourceId) choices.set(key, product);
  }
  return [...choices.values()];
}
