import "server-only";
import { access } from "node:fs/promises";
import { cache } from "react";
import { catalogTryOnHref } from "./catalog-try-on";
import type { EditorialCatalogCollection } from "./editorial-catalog-collections";
import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { laudarteProduct, loadLaudarteCatalog } from "./laudarte-source";
import { lumenProduct, loadLumenCenterCatalog } from "./lumen-center-source";
import { loadNaturedesignCatalog, naturedesignProduct } from "./naturedesign-source";
import { publicProductByRoute, publicProductHref } from "./public-catalog";

const loaders = {
  "lumen-center": loadLumenCenterCatalog,
  laudarte: loadLaudarteCatalog,
  naturedesign: loadNaturedesignCatalog,
};

function collectionConfiguration(collection: EditorialCatalogCollection, product: FurnitureCatalogProduct) {
  if (collection.kind === "pendant") {
    const model = product.source === "lumen-center" ? lumenProduct(product.sourceId)
      : product.source === "laudarte" ? laudarteProduct(product.sourceId) : undefined;
    if (model?.type !== "pendant") return null;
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

export async function resolveEditorialCollection(collection: EditorialCatalogCollection, products: FurnitureCatalogProduct[]) {
  const results = await Promise.all(collection.products.map(async ({ source, sourceId }) => {
    const id = `${source}:${sourceId}`;
    const product = publicProductByRoute(products, source, sourceId);
    if (!product) return { id, reason: "not-published" } as const;
    const configuration = collectionConfiguration(collection, product);
    if (!configuration) return { id, reason: "wrong-type" } as const;
    if (!/^\/(?:[a-z0-9_-]+\/)*[a-z0-9_.-]+\.(?:webp|avif|png|jpe?g)$/i.test(product.image)
      || !(await access(`public${product.image}`).then(() => true, () => false))) {
      return { id, reason: "missing-image" } as const;
    }
    return { card: {
      id: product.id,
      name: product.name,
      brand: product.brand,
      image: product.image,
      price: product.price,
      href: publicProductHref(product),
      tryHref: catalogTryOnHref({ source, studioId: product.id, variant: configuration.variant }),
      size: configuration.size,
      detail: configuration.detail,
    } } as const;
  }));
  return {
    cards: results.flatMap(result => result.card ? [result.card] : []),
    excluded: results.flatMap(result => result.reason ? [{ id: result.id, reason: result.reason }] : []),
  };
}

// Product details and images come from the same checked-in catalog as the product pages.
// The existing pricing loaders handle unavailable quotes independently of product visibility.
export const loadEditorialCollection = cache(async (collection: EditorialCatalogCollection) => {
  const sources = new Set(collection.products.map(product => product.source));
  const products = await Promise.all(Object.entries(loaders).flatMap(([source, load]) =>
    sources.has(source as FurnitureCatalogProduct["source"]) ? [load()] : [],
  ));
  return resolveEditorialCollection(collection, products.flat());
});
