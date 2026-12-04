import "server-only";
import { access } from "node:fs/promises";
import { cache } from "react";
import { catalogTryOnHref } from "./catalog-try-on";
import { catalogCollectionHref, collectionPageSize, type EditorialCatalogCollection } from "./editorial-catalog-collections";
import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { laudarteProduct, loadLaudarteCatalog } from "./laudarte-source";
import { lumenProduct, loadLumenCenterCatalog } from "./lumen-center-source";
import { loadNaturedesignCatalog, naturedesignProduct } from "./naturedesign-source";
import { publicProductHref } from "./public-catalog";

const loaders = {
  "lumen-center": loadLumenCenterCatalog,
  laudarte: loadLaudarteCatalog,
  naturedesign: loadNaturedesignCatalog,
};

function collectionConfiguration(collection: EditorialCatalogCollection, product: FurnitureCatalogProduct) {
  if (collection.kind === "pendant") {
    const model = product.source === "lumen-center" ? lumenProduct(product.sourceId)
      : product.source === "laudarte" ? laudarteProduct(product.sourceId) : undefined;
    if (model?.type !== "pendant" || model.component) return null;
    const current = model.variants[0];
    const detail = current.specs.find(({ name }) => name === "Цветовая температура")
      ?? current.specs.find(({ name }) => name === "Цоколь");
    return { size: current.size, detail: detail ? `${detail.name} — ${detail.value}` : current.finish, variant: current.sku };
  }

  const model = product.source === "naturedesign" ? naturedesignProduct(product.sourceId) : undefined;
  if (model?.type !== (collection.kind === "dining_table" ? "Обеденный стол" : "Диван")) return null;
  const current = model.variants[0];
  const specs = new Map(current.specs.map(({ name, value }) => [name, value]));
  const tableMaterials = ["Столешница и основание", "Столешница", "Основание", "Отделка основания"];
  const detail = collection.kind === "dining_table"
    ? tableMaterials.filter(name => specs.has(name)).map(name => `${name} — ${specs.get(name)}`).join(" · ")
    : ["Основание", "Обивка", "Состав"].filter(name => specs.has(name)).slice(0, 1)
      .map(name => `${name} — ${specs.get(name)}`).join("");
  return { size: current.size, detail, variant: current.id };
}

export type EditorialCollectionCard = {
  id: string;
  name: string;
  brand: string;
  image: string;
  price: number;
  href: string;
  tryHref: string;
  size: string;
  detail: string;
};

export type EditorialCollectionChunk = {
  cards: EditorialCollectionCard[];
  nextHref: string | null;
};

export async function resolveEditorialCollection(collection: EditorialCatalogCollection, products: FurnitureCatalogProduct[]) {
  const featuredRanks = new Map(collection.featured.map(({ source, sourceId }, index) => [`${source}:${sourceId}`, index]));
  const sourceIds = new Set<string>(collection.sources);
  const candidates = products.filter(product => sourceIds.has(product.source));
  const candidatesById = new Map(candidates.map(product => [product.id, product]));
  const results = await Promise.all([...candidatesById.values()].map(async product => {
    const { source, id } = product;
    const configuration = collectionConfiguration(collection, product);
    if (!configuration) return featuredRanks.has(id) ? { id, reason: "wrong-type" } as const : null;
    if (!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:webp|avif|png|jpe?g)$/i.test(product.image)
      || !(await access(`public${product.image}`).then(() => true, () => false))) {
      return { id, reason: "missing-image" } as const;
    }
    const card: EditorialCollectionCard = {
      id: product.id,
      name: product.name,
      brand: product.brand,
      image: product.image,
      price: product.price,
      href: publicProductHref(product),
      tryHref: catalogTryOnHref({ source, studioId: product.id, variant: configuration.variant }),
      size: configuration.size,
      detail: configuration.detail,
    };
    return { card };
  }));
  const rank = ({ id }: EditorialCollectionCard) => featuredRanks.get(id) ?? featuredRanks.size;
  const cards = results.flatMap(result => result?.card ? [result.card] : [])
    .sort((first, second) => rank(first) - rank(second) || (first.id < second.id ? -1 : first.id > second.id ? 1 : 0));
  return {
    cards,
    excluded: [
      ...[...featuredRanks.keys()].filter(id => !candidatesById.has(id)).map(id => ({ id, reason: "not-published" })),
      ...results.flatMap(result => result?.reason ? [{ id: result.id, reason: result.reason }] : []),
    ],
  };
}

export function editorialCollectionChunk(slug: string, cards: EditorialCollectionCard[], page: number): EditorialCollectionChunk | null {
  const start = (page - 1) * collectionPageSize;
  if (start >= cards.length) return null;
  const end = start + collectionPageSize;
  return { cards: cards.slice(start, end), nextHref: end < cards.length ? catalogCollectionHref(slug, page + 1) : null };
}

// Product details and images come from the same checked-in catalog as the product pages.
// The existing pricing loaders handle unavailable quotes independently of product visibility.
export const loadEditorialCollection = cache(async (collection: EditorialCatalogCollection) => {
  const products = await Promise.all(collection.sources.map(source => loaders[source]()));
  return resolveEditorialCollection(collection, products.flat());
});
