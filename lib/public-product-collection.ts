import type { FurnitureCatalogProduct } from "./furniture-catalog";
import { mergeFugaCatalogCards } from "./fuga-catalog-groups.ts";
import { normalizeCatalogText, publicBrandSlug, publicProductHref } from "./public-catalog.ts";

const collectionFields = new Set(["коллекция", "название коллекции", "серия", "линейка", "collection", "series"]);
const modelFields = new Set(["модель", "название модели", "model"]);
const absentValues = new Set(["нет", "нет коллекции", "без коллекции", "не указано", "не указана", "n a"]);

function usableName(value: string | undefined) {
  const name = value?.trim();
  const normalized = name ? normalizeCatalogText(name) : "";
  return name && normalized && !absentValues.has(normalized) ? name : "";
}

export function publicProductCollection(product: FurnitureCatalogProduct) {
  const param = (keys: Set<string>) => product.parameters.find(({ name, value }) =>
    keys.has(normalizeCatalogText(name)) && usableName(value),
  )?.value;
  const name = usableName(param(collectionFields)) || usableName(product.collection) || usableName(param(modelFields));
  if (!name) return null;
  const manufacturer = normalizeCatalogText(product.manufacturer || product.brand);
  return { name, key: `${manufacturer}:${normalizeCatalogText(name)}` };
}

export function publicCollectionProducts(product: FurnitureCatalogProduct, products: FurnitureCatalogProduct[]) {
  const collection = publicProductCollection(product);
  if (!collection) return null;
  const brand = publicBrandSlug(product.brand);
  const currentHref = publicProductHref(product);
  const matches = mergeFugaCatalogCards(products.filter(candidate =>
    publicBrandSlug(candidate.brand) === brand &&
    publicProductCollection(candidate)?.key === collection.key,
  )).filter(candidate => publicProductHref(candidate) !== currentHref);
  if (!matches.length) return null;
  const diverse = new Map<string, FurnitureCatalogProduct>();
  const otherArticles: FurnitureCatalogProduct[] = [];
  for (const candidate of matches) {
    const modelName = normalizeCatalogText(candidate.name);
    if (diverse.has(modelName)) otherArticles.push(candidate);
    else diverse.set(modelName, candidate);
  }
  return { ...collection, products: [...diverse.values(), ...otherArticles] };
}
