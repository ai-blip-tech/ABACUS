import "server-only";
import { access } from "node:fs/promises";
import { cache } from "react";
import { catalogTryOnHref } from "./catalog-try-on";
import { catalogCollectionHref, collectionPageSize, type EditorialCatalogCollection, type EditorialCollectionSection } from "./editorial-catalog-collections";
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

function collectionConfiguration(collection: EditorialCatalogCollection, product: FurnitureCatalogProduct, section?: EditorialCollectionSection) {
  const { kind } = collection;
  if (kind === "pendant" || kind === "wall" || kind === "lighting-overview") {
    const model = product.source === "lumen-center" ? lumenProduct(product.sourceId)
      : product.source === "laudarte" ? laudarteProduct(product.sourceId) : undefined;
    if (!model || model.component || model.diagram) return null;
    if (kind === "lighting-overview" ? !["pendant", "wall", "ceiling", "floor", "table"].includes(model.type) : model.type !== kind) return null;
    const current = model.variants[0];
    const keys = kind === "wall" ? ["Управление", "Цоколь", "Источник света"] : ["Цветовая температура", "Цоколь"];
    const detail = keys.flatMap(key => current.specs.filter(({ name }) => name === key))[0];
    return { size: current.size, detail: detail ? `${detail.name} — ${detail.value}` : current.finish, variant: current.sku };
  }

  const model = product.source === "naturedesign" ? naturedesignProduct(product.sourceId) : undefined;
  if (!model) return null;
  const current = model.variants[0];
  const specs = new Map(current.specs.map(({ name, value }) => [name, value]));
  const detail = (keys: string[], limit = keys.length) => keys.filter(name => specs.has(name)).slice(0, limit)
    .map(name => `${name} — ${specs.get(name)}`).join(" · ");
  const configuration = { size: current.size, variant: current.id };
  switch (kind) {
    case "dining_table":
      return model.type === "Обеденный стол" ? {
        ...configuration, detail: detail(["Столешница и основание", "Столешница", "Основание", "Отделка основания"]),
      } : null;
    case "sofa":
      return model.type === "Диван" ? { ...configuration, detail: detail(["Основание", "Обивка", "Состав"], 1) } : null;
    case "dining-chair": {
      const typeMatches = section?.supplemental ? model.type === "Барный стул" : ["Стул", "Обеденное кресло"].includes(model.type);
      const seatHeight = detail(["Высота сиденья"]);
      return typeMatches && (!section?.supplemental || seatHeight) ? {
        ...configuration, size: seatHeight || current.size, detail: detail(["Обивка", "Материал сиденья"]),
      } : null;
    }
    case "furniture-overview":
      return { ...configuration, detail: detail(["Спальное место", "Обивка", "Столешница", "Код схемы фабрики", "Основание"], 1) };
  }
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
  sectionId?: string;
};

export type EditorialCollectionChunk = {
  cards: EditorialCollectionCard[];
  nextHref: string | null;
};

export async function resolveEditorialCollection(collection: EditorialCatalogCollection, products: FurnitureCatalogProduct[]) {
  const sectionByProduct = new Map<string, EditorialCollectionSection>(collection.sections?.flatMap(section =>
    section.products.map(({ source, sourceId }) => [`${source}:${sourceId}`, section] as const)));
  const featuredIds = collection.featured?.map(({ source, sourceId }) => `${source}:${sourceId}`) ?? [...sectionByProduct.keys()];
  const featuredRanks = new Map(featuredIds.map((id, index) => [id, index]));
  const sourceIds = new Set<string>(collection.sources);
  const candidates = products.filter(product => sourceIds.has(product.source) && (!collection.curated || featuredRanks.has(product.id)));
  const candidatesById = new Map(candidates.map(product => [product.id, product]));
  const results = await Promise.all([...candidatesById.values()].map(async product => {
    const { source, id } = product;
    const section = sectionByProduct.get(id);
    const configuration = collectionConfiguration(collection, product, section);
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
      sectionId: section?.id,
    };
    return { card };
  }));
  const rank = ({ id }: EditorialCollectionCard) => featuredRanks.get(id) ?? featuredRanks.size;
  const cards = results.flatMap(result => result?.card ? [result.card] : [])
    .sort((first, second) => rank(first) - rank(second) || (first.id < second.id ? -1 : first.id > second.id ? 1 : 0));
  return {
    cards: cards.filter(({ id }) => !sectionByProduct.get(id)?.supplemental),
    supplementalCards: cards.filter(({ id }) => sectionByProduct.get(id)?.supplemental),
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
